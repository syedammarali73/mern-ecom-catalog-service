import { body, param } from 'express-validator';

export const updateToppingValidator = [
    param('toppingId')
        .isMongoId()
        .withMessage('Topping Id should be a valid MongoId'),
    body('name')
        .exists()
        .withMessage('Topping name is required')
        .isString()
        .withMessage('Topping name should be a string'),
    body('price')
        .exists()
        .withMessage('Price is required')
        .isNumeric()
        .withMessage('Price must be a number')
        .isFloat({ min: 0 })
        .withMessage('Price cannot be negative'),
    body('tenantId')
        .exists()
        .withMessage('Tenant Id is required')
        .isString()
        .withMessage('Tenant Id should be a string'),
    body('categoryId')
        .exists()
        .withMessage('Category Id is required')
        .isMongoId()
        .withMessage('Category Id should be a valid MongoId'),
];
