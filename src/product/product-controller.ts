import type { NextFunction, Response } from 'express';
import type { Request } from 'express-jwt';
import type { ProductService } from './product-service.js';
import { validationResult } from 'express-validator';
import createHttpError from 'http-errors';
import type { FileStorage } from '../common/types/storage.js';
import { v4 as uuidv4 } from 'uuid';
import type { UploadedFile } from 'express-fileupload';
import type { Product } from './product-model.js';
import type { Logger } from 'winston';
import type { AuthRequest, Filter } from '../common/types/index.js';
import { Roles } from '../common/constants/index.js';
import mongoose from 'mongoose';
import config from 'config';
import type { MessageProducerBroker } from '../common/types/broker.js';
import { mapToObject } from '../utils.js';
import { ProductEvents } from './product-types.js';

export class ProductController {
    constructor(
        private productService: ProductService,
        private storage: FileStorage,
        private logger: Logger,
        private broker: MessageProducerBroker,
    ) {}

    getPricing = async (req: Request, res: Response, next: NextFunction) => {
        const productId = req.params.productId;
        if (
            typeof productId !== 'string' ||
            !mongoose.Types.ObjectId.isValid(productId)
        ) {
            return next(createHttpError(400, 'Invalid product id.'));
        }

        const product = await this.productService.getProductPricing(productId);
        if (!product) {
            return next(createHttpError(404, 'Product not found.'));
        }

        return res.json({
            id: product._id.toString(),
            priceConfiguration: mapToObject(product.priceConfiguration),
        });
    };
    create = async (req: Request, res: Response, next: NextFunction) => {
        const result = validationResult(req);

        if (!result.isEmpty()) {
            return next(createHttpError(400, result.array()[0]?.msg as string));
        }

        const image = req.files!.image as UploadedFile;
        const imageName = uuidv4();

        await this.storage.upload({
            filename: imageName,
            fileData: Buffer.from(image.data.buffer),
        });

        const {
            name,
            description,
            priceConfiguration,
            attributes,
            tenantId,
            categoryId,
            isPublish,
        } = req.body;

        const product = {
            name,
            description,
            priceConfiguration: JSON.parse(priceConfiguration as string),
            attributes: JSON.parse(attributes as string),
            tenantId,
            categoryId,
            isPublish,
            image: imageName,
        };

        const newProduct = await this.productService.createProduct(
            product as Product,
        );

        const brokerMessage = {
            event_type: ProductEvents.PRODUCT_CREATE,
            data: {
                id: newProduct._id,
                priceConfiguration: mapToObject(newProduct.priceConfiguration),
            },
        };

        await this.broker.sendMessage(
            config.get('kafka.topic'),
            JSON.stringify(brokerMessage),
        );

        this.logger.info(`A product is created.`, { _id: newProduct?._id });

        res.json({ id: newProduct._id });
    };

    update = async (req: Request, res: Response, next: NextFunction) => {
        const result = validationResult(req);

        if (!result.isEmpty()) {
            return next(createHttpError(400, result.array()[0]?.msg as string));
        }

        const productId = req.params.productId;

        // check if tenant has access to the product
        const product = await this.productService.getProduct(String(productId));

        if (!product) {
            return next(createHttpError(404, 'Product not found.'));
        }

        if ((req as AuthRequest).auth.role !== Roles.ADMIN) {
            const tenant = (req as AuthRequest).auth.tenant;

            if (product.tenantId !== String(tenant)) {
                return next(
                    createHttpError(
                        403,
                        'You are not allowed to access this product',
                    ),
                );
            }
        }

        let imageName: string | undefined;

        let oldImage: string | undefined;

        if (req.files?.image) {
            oldImage = await this.productService.getProductImage(
                productId as string,
            );

            const image = req.files.image as UploadedFile;

            imageName = uuidv4();

            await this.storage.upload({
                filename: imageName,

                fileData: Buffer.from(image.data.buffer),
            });

            await this.storage.delete(oldImage!);
        }

        const {
            name,
            description,
            priceConfiguration,
            attributes,
            tenantId,
            categoryId,
            isPublish,
        } = req.body;

        const productToUpdate = {
            name,
            description,
            priceConfiguration: JSON.parse(priceConfiguration as string),
            attributes: JSON.parse(attributes as string),
            tenantId,
            categoryId,
            isPublish,
            image: imageName ? imageName : oldImage,
        };

        const updatedProduct = await this.productService.updateProduct(
            productId as string,
            productToUpdate as Product,
        );

        if (!updatedProduct) {
            return next(createHttpError(404, 'Product not found.'));
        }

        const brokerMessage = {
            event_type: ProductEvents.PRODUCT_UPDATE,
            data: {
                id: updatedProduct._id,
                priceConfiguration: mapToObject(
                    updatedProduct.priceConfiguration,
                ),
            },
        };

        await this.broker.sendMessage(
            config.get('kafka.topic'),
            JSON.stringify(brokerMessage),
        );
        this.logger.info(`The product is updated.`, {
            _id: updatedProduct?._id,
        });

        res.json({ id: productId });
    };

    list = async (req: Request, res: Response, next: NextFunction) => {
        const { q, tenantId, categoryId, isPublish } = req.query;

        const filters: Filter = {};

        if (isPublish === 'true') {
            filters.isPublish = true;
        }

        if (tenantId) {
            filters.tenantId = tenantId as string;
        }

        if (
            categoryId &&
            mongoose.Types.ObjectId.isValid(categoryId as string)
        ) {
            filters.categoryId = new mongoose.Types.ObjectId(
                categoryId as string,
            );
        }

        const products = await this.productService.getProducts(
            q as string,
            filters,
            {
                page: req.query.page
                    ? Number.parseInt(req.query.page as string, 10)
                    : 1,
                limit: req.query.limit
                    ? Number.parseInt(req.query.limit as string, 10)
                    : 10,
            },
        );

        const finalProducts = (products.data as Product[]).map(
            (product: Product) => {
                return {
                    ...product,
                    image: this.storage.getObjectUri(product.image),
                };
            },
        );

        this.logger.info('products are fetched:', products);

        res.json({
            data: finalProducts,
            total: products.total,
            pageSize: products.limit,
            currentPage: products.page,
        });
    };
}
