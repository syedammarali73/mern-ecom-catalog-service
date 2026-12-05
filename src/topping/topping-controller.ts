import type { NextFunction, Request, Response } from 'express';
import type { UploadedFile } from 'express-fileupload';
import { v4 as uuidv4 } from 'uuid';
import { Types } from 'mongoose';
import type { FileStorage } from '../common/types/storage.js';
import type { CreateRequestBody, Topping } from './topping-types.js';
import type { ToppingService } from './topping-service.js';
import type { Logger } from 'winston';
import { validationResult } from 'express-validator';
import createHttpError from 'http-errors';

export class ToppingController {
    constructor(
        private storage: FileStorage,
        private toppingService: ToppingService,
        private logger: Logger,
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
