export function calculateContractEndsOn(
    contractStartsOn: Date | null,
    contractDurationMonths: number | null,
): Date | null {
    if (contractStartsOn === null || contractDurationMonths === null) {
        return null;
    }

    return addMonths(contractStartsOn, contractDurationMonths);
}

function addMonths(date: Date, months: number): Date {
    const day = date.getUTCDate();
    const shifted = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
    );
    const lastDayOfTargetMonth = new Date(
        Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0),
    ).getUTCDate();

    shifted.setUTCDate(Math.min(day, lastDayOfTargetMonth));

    return shifted;
}
