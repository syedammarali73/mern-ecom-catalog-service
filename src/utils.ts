export const calculateDiscount = (price: number, percentage: number) => {
    return price * (percentage / 100);
};

export function mapToObject(map: Map<string, unknown> | null | undefined) {
    const obj: Record<string, unknown> = {};
    if (!map) return obj;

    for (const [key, value] of map) {
        obj[key] = value instanceof Map ? mapToObject(value) : value;
    }
    return obj;
}
