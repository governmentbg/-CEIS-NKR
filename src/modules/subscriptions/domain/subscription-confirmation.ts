import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { createUuid } from "@/building-blocks/domain/ids";
import type { SubscriptionFilterType } from "./subscription-filter-type";

const maxAttemptCount = 5;
const resendCooldownMilliseconds = 2 * 60 * 1000;
const confirmationExpiryMilliseconds = 30 * 60 * 1000;
const confirmationCodeDigitCount = 8;
const confirmationCodeUpperBound = 10 ** confirmationCodeDigitCount;

export interface SubscriptionConfirmationProps extends IAuditedEntity {
    readonly id: string;
    readonly email: string;
    readonly locale: CultureType;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
    readonly codeHash: string;
    readonly attemptCount: number;
    readonly lastSendFailed: boolean;
    readonly ipAddress: string | null;
    readonly sentAt: Date;
}

export interface IssueSubscriptionConfirmationInput {
    readonly email: string;
    readonly locale: CultureType;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
    readonly codeHash: string;
    readonly ipAddress: string | null;
}

export interface RegenerateSubscriptionConfirmationInput {
    readonly locale: CultureType;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
    readonly codeHash: string;
    readonly ipAddress: string | null;
}

export interface RefreshStagedFilterInput {
    readonly locale: CultureType;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

// Generates the code applicants enter to prove control of the mailbox. Not a
// password: entropy is bounded by the attempt cap (see maxAttemptCount), not
// by this range, so a plain modulo is fine despite its slight bias.
export function generateSubscriptionConfirmationCode(): string {
    const randomValues = new Uint32Array(1);
    globalThis.crypto.getRandomValues(randomValues);
    const [randomValue] = randomValues;

    return (randomValue % confirmationCodeUpperBound)
        .toString()
        .padStart(confirmationCodeDigitCount, "0");
}

export class SubscriptionConfirmation extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _email: string;
    private _locale: CultureType;
    private _type: SubscriptionFilterType;
    private _filter: unknown;
    private _canonicalFilterKey: string;
    private _codeHash: string;
    private _attemptCount: number;
    private _lastSendFailed: boolean;
    private _ipAddress: string | null;
    private _sentAt: Date;

    private _isPersisted: boolean;

    public constructor(props: SubscriptionConfirmationProps) {
        super(props);
        this._id = props.id;
        this._email = props.email;
        this._locale = props.locale;
        this._type = props.type;
        this._filter = props.filter;
        this._canonicalFilterKey = props.canonicalFilterKey;
        this._codeHash = props.codeHash;
        this._attemptCount = props.attemptCount;
        this._lastSendFailed = props.lastSendFailed;
        this._ipAddress = props.ipAddress;
        this._sentAt = new Date(props.sentAt);

        this._isPersisted = true;
    }

    public get id(): string {
        return this._id;
    }

    public get email(): string {
        return this._email;
    }

    public get locale(): CultureType {
        return this._locale;
    }

    public get type(): SubscriptionFilterType {
        return this._type;
    }

    public get filter(): unknown {
        return this._filter;
    }

    public get canonicalFilterKey(): string {
        return this._canonicalFilterKey;
    }

    public get codeHash(): string {
        return this._codeHash;
    }

    public get attemptCount(): number {
        return this._attemptCount;
    }

    public get lastSendFailed(): boolean {
        return this._lastSendFailed;
    }

    public get ipAddress(): string | null {
        return this._ipAddress;
    }

    public get sentAt(): Date {
        return new Date(this._sentAt);
    }

    public get isPersisted(): boolean {
        return this._isPersisted;
    }

    public get isBlocked(): boolean {
        return this._attemptCount >= maxAttemptCount;
    }

    // A delivered code that nobody entered must eventually stop working, so an
    // intercepted or forwarded email can't be used to confirm the subscription
    // long after it was requested.
    public isExpired(now: Date = new Date()): boolean {
        return (
            this._sentAt.getTime() + confirmationExpiryMilliseconds <=
            now.getTime()
        );
    }

    public static issue(
        input: IssueSubscriptionConfirmationInput,
    ): SubscriptionConfirmation {
        const confirmation = new SubscriptionConfirmation({
            id: createUuid(),
            email: input.email,
            locale: input.locale,
            type: input.type,
            filter: input.filter,
            canonicalFilterKey: input.canonicalFilterKey,
            codeHash: input.codeHash,
            attemptCount: 0,
            lastSendFailed: false,
            ipAddress: input.ipAddress,
            sentAt: new Date(),
        });
        confirmation._isPersisted = false;

        return confirmation;
    }

    public isWithinResendCooldown(now: Date = new Date()): boolean {
        return (
            this._sentAt.getTime() + resendCooldownMilliseconds > now.getTime()
        );
    }

    // Issues a fresh code once the resend cooldown has passed, resetting the
    // attempt count so an earlier run of wrong guesses does not carry over.
    public regenerate(input: RegenerateSubscriptionConfirmationInput): void {
        this._locale = input.locale;
        this._type = input.type;
        this._filter = input.filter;
        this._canonicalFilterKey = input.canonicalFilterKey;
        this._codeHash = input.codeHash;
        this._ipAddress = input.ipAddress;
        this._attemptCount = 0;
        this._lastSendFailed = false;
        this._sentAt = new Date();
    }

    // Updates the staged filter without touching the outstanding code, for a
    // repeat request that lands inside the resend cooldown.
    public refreshStagedFilter(input: RefreshStagedFilterInput): void {
        this._locale = input.locale;
        this._type = input.type;
        this._filter = input.filter;
        this._canonicalFilterKey = input.canonicalFilterKey;
    }

    public recordFailedAttempt(): void {
        this._attemptCount += 1;
    }

    // Marks that the code this row currently holds was never actually
    // delivered, so a later request must attempt delivery again instead of
    // silently treating the resend cooldown as satisfied.
    public markSendFailed(): void {
        this._lastSendFailed = true;
    }

    public markPersisted(): void {
        this._isPersisted = true;
    }
}
