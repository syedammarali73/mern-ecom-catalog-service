import type { Category } from '../../src/category/category-types.js';

export const createCategoryData = (): Category => ({
    name: 'Pizza',
    priceConfiguration: {
        Size: {
            priceType: 'base',
            availableOptions: ['Small', 'Medium', 'Large'],
        },
        Crust: {
            priceType: 'additional',
            availableOptions: ['Thin', 'Thick'],
        },
    },
    attributes: [
        {
            name: 'isHit',
            widgetType: 'switch',
            defaultValue: 'No',
            availableOptions: ['Yes', 'No'],
        },
        {
            name: 'Spiciness',
            widgetType: 'radio',
            defaultValue: 'Medium',
            availableOptions: ['Less', 'Medium', 'Hot'],
        },
    ],
});

export const createCategoriesData = (): Category[] => [
    createCategoryData(),
    {
        name: 'Burger',
        priceConfiguration: {
            Size: {
                priceType: 'base',
                availableOptions: ['Single', 'Double'],
            },
            Cheese: {
                priceType: 'additional',
                availableOptions: ['Cheddar', 'Mozzarella'],
            },
        },
        attributes: [
            {
                name: 'Spiciness',
                widgetType: 'radio',
                defaultValue: 'Medium',
                availableOptions: ['Less', 'Medium', 'Hot'],
            },
        ],
    },
];
