import type { NextFunction, Request, Response } from 'express';
import type { UploadedFile } from 'express-fileupload';
import { v4 as uuidv4 } from 'uuid';
import { Types } from 'mongoose';
import type { FileStorage } from '../common/types/storage.js';
import {
    ToppingEvents,
    type CreateRequestBody,
    type Topping,
    type UpdateRequestBody,
} from './topping-types.js';
import type { ToppingService } from './topping-service.js';
import type { Logger } from 'winston';
import { validationResult } from 'express-validator';
import createHttpError from 'http-errors';
import type { AuthRequest } from '../common/types/index.js';
import { Roles } from '../common/constants/index.js';
import type { MessageProducerBroker } from '../common/types/broker.js';
import config from 'config';

export class ToppingController {
    constructor(
        private storage: FileStorage,
        private toppingService: ToppingService,
        private logger: Logger,
        private broker: MessageProducerBroker,
    ) {}

    create = async (
        req: Request<object, object, CreateRequestBody>,
        res: Response,
        next: NextFunction,
    ) => {
        const result = validationResult(req);

        if (!result.isEmpty()) {
            return next(createHttpError(400, result.array()[0]?.msg as string));
        }

        const image = req.files!.image as UploadedFile;
        const fileUuid = uuidv4();

        await this.storage.upload({
            filename: fileUuid,
            fileData: Buffer.from(image.data.buffer),
        });

        const { name, price, tenantId, categoryId } = req.body;

        const toppingData: Topping = {
            name,
            price,
            tenantId,
            image: fileUuid,
            categoryId: new Types.ObjectId(categoryId),
        };

        const savedTopping = await this.toppingService.create(toppingData);

        const brokerMessage = {
            event_type: ToppingEvents.TOPPING_CREATE,
            data: {
                id: savedTopping.id,
                price: savedTopping.price,
                tenantId: savedTopping.tenantId,
            },
        };

        await this.broker.sendMessage(
            config.get('kafka.topic1'),
            JSON.stringify(brokerMessage),
        );

        this.logger.info(`A topping is created.`, { _id: savedTopping?._id });

        res.json({ id: savedTopping._id });
    };

    getOne = async (req: Request, res: Response, next: NextFunction) => {
        const result = validationResult(req);

        if (!result.isEmpty()) {
            return next(createHttpError(400, result.array()[0]?.msg as string));
        }

        const toppingId = req.params.toppingId;

        if (typeof toppingId !== 'string') {
            return next(createHttpError(400, 'Topping Id is required.'));
        }

        const topping = await this.toppingService.getTopping(toppingId);

        if (!topping) {
            return next(createHttpError(404, 'Topping not found.'));
        }

        res.json({
            ...topping.toObject(),
            image: this.storage.getObjectUri(topping.image),
        });
    };

    update = async (req: Request, res: Response, next: NextFunction) => {
        const result = validationResult(req);

        if (!result.isEmpty()) {
            return next(createHttpError(400, result.array()[0]?.msg as string));
        }

        const toppingId = req.params.toppingId;

        if (typeof toppingId !== 'string') {
            return next(createHttpError(400, 'Topping Id is required.'));
        }

        const topping = await this.toppingService.getTopping(toppingId);

        if (!topping) {
            return next(createHttpError(404, 'Topping not found.'));
        }

        const body = req.body as UpdateRequestBody;

        if ((req as AuthRequest).auth.role !== Roles.ADMIN) {
            const tenant = (req as AuthRequest).auth.tenant;

            if (topping.tenantId !== String(tenant)) {
                return next(
                    createHttpError(
                        403,
                        'You are not allowed to access this topping',
                    ),
                );
            }

            if (body.tenantId !== topping.tenantId) {
                return next(
                    createHttpError(
                        403,
                        'You are not allowed to change the topping tenant.',
                    ),
                );
            }
        }

        let imageName = topping.image;
        let oldImage: string | undefined;

        if (req.files?.image) {
            oldImage = topping.image;
            const image = req.files.image as UploadedFile;
            imageName = uuidv4();

            await this.storage.upload({
                filename: imageName,
                fileData: image.data,
            });
        }

        const { name, price, tenantId, categoryId } = body;
        const toppingData: Topping = {
            name,
            price,
            tenantId,
            image: imageName,
            categoryId: new Types.ObjectId(categoryId),
        };

        const updatedTopping = await this.toppingService.updateTopping(
            toppingId,
            toppingData,
        );

        if (!updatedTopping) {
            return next(createHttpError(404, 'Topping not found.'));
        }

        if (oldImage) await this.storage.delete(oldImage);

        const brokerMessage = {
            event_type: ToppingEvents.TOPPING_UPDATE,
            data: {
                id: updatedTopping.id,
                price: updatedTopping.price,
                tenantId: updatedTopping.tenantId,
            },
        };

        await this.broker.sendMessage(
            config.get('kafka.topic1'),
            JSON.stringify(brokerMessage),
        );

        this.logger.info('A topping is updated.', { _id: updatedTopping._id });
        res.json({ id: updatedTopping._id });
    };

    list = async (req: Request, res: Response, next: NextFunction) => {
        const result = validationResult(req);

        if (!result.isEmpty()) {
            return next(createHttpError(400, result.array()[0]?.msg as string));
        }

        const { tenantId, categoryId, page = 1, limit = 10 } = req.query;

        const currentPage = Number(page);
        const pageSize = Number(limit);

        const { data, total } = await this.toppingService.getAll(
            tenantId as string,
            currentPage,
            pageSize,
            categoryId as string,
        );

        const readyToppings = data.map((topping) => {
            return {
                ...topping.toObject(),
                image: this.storage.getObjectUri(topping.image),
            };
        });

        res.json({ data: readyToppings, total, pageSize, currentPage });
    };
}
