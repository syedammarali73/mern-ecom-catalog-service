import mongoose, { type QueryFilter } from 'mongoose';
import toppingModel from './topping-model.js';
import type { Topping } from './topping-types.js';

export class ToppingService {
    async create(topping: Topping) {
        return await toppingModel.create(topping);
    }

    async getTopping(toppingId: string) {
        return await toppingModel.findById(toppingId);
    }

    async getAll(
        tenantId: string,
        page: number,
        limit: number,
        categoryId?: string,
    ) {
        const skip = (page - 1) * limit;
        const filter: QueryFilter<Topping> = tenantId ? { tenantId } : {};
        if (categoryId) {
            filter.categoryId = categoryId;
        }

        const [data, total] = await Promise.all([
            toppingModel.find(filter).skip(skip).limit(limit),

            toppingModel.countDocuments(filter),
        ]);

        return { data, total };
    }
}
