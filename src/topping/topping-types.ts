import mongoose from 'mongoose';

export interface Topping {
    _id?: mongoose.Types.ObjectId;
    name: string;
    price: number;
    tenantId: string;
    image: string;
    categoryId?: mongoose.Types.ObjectId;
}

export interface CreateRequestBody {
    name: string;
    price: number;
    tenantId: string;
    categoryId: string;
}

export type UpdateRequestBody = CreateRequestBody;
