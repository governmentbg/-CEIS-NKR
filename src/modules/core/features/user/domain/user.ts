import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { type Result, success } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { UserProfileImageUpdatedEvent } from "./domain-events";

export const firstNameMaxLength = StringType.Text25;
export const lastNameMaxLength = StringType.Text25;
export const workPositionMaxLength = StringType.Text250;
export const emailUsernameMaxLength = StringType.Text50;

export interface UserProps extends IAuditedEntity {
    readonly id: string;
    readonly firstName: string;
    readonly middleName: string | null;
    readonly lastName: string | null;
    readonly uniqueIdentificationNumberHash: string | null;
    readonly email: string;
    readonly emailVerified: boolean;
    readonly imageUrl: string | null;
    readonly imageDocumentId: string | null;
    readonly culture: CultureType;
    readonly workPosition: string | null;
    readonly phone: string | null;
    readonly banned: boolean;
    readonly bannedAt: Date | null;
}

export interface UpdateProfileInput {
    readonly email: string;
    readonly culture: CultureType;
    readonly firstName: string;
    readonly lastName: string | null;
    readonly middleName: string | null;
    readonly phone: string | null;
    readonly workPosition: string | null;
}

export interface UpdateProfileImageInput {
    readonly imageDocumentId: string;
    readonly imageUrl: string;
}

export interface UpdateProfileImageResult {
    readonly domainEvents: readonly UserProfileImageUpdatedEvent[];
}

export class User extends AuditedEntityBase {
    private readonly _id: string;
    private _firstName: string;
    private _middleName: string | null;
    private _lastName: string | null;
    private readonly _uniqueIdentificationNumberHash: string | null;
    private _email: string;
    private _emailVerified: boolean;
    private _imageUrl: string | null;
    private _imageDocumentId: string | null;
    private _culture: CultureType;
    private _workPosition: string | null;
    private _phone: string | null;
    private _banned: boolean;
    private _bannedAt: Date | null;

    public constructor(props: UserProps) {
        super(props);
        this._id = props.id;
        this._firstName = props.firstName;
        this._middleName = props.middleName;
        this._lastName = props.lastName;
        this._uniqueIdentificationNumberHash =
            props.uniqueIdentificationNumberHash;
        this._email = props.email;
        this._emailVerified = props.emailVerified;
        this._imageUrl = props.imageUrl;
        this._imageDocumentId = props.imageDocumentId;
        this._culture = props.culture;
        this._workPosition = props.workPosition;
        this._phone = props.phone;
        this._banned = props.banned;
        this._bannedAt = props.bannedAt;
    }

    public get id(): string {
        return this._id;
    }

    public get firstName(): string {
        return this._firstName;
    }

    public get middleName(): string | null {
        return this._middleName;
    }

    public get lastName(): string | null {
        return this._lastName;
    }

    public get uniqueIdentificationNumberHash(): string | null {
        return this._uniqueIdentificationNumberHash;
    }

    public get email(): string {
        return this._email;
    }

    public get emailVerified(): boolean {
        return this._emailVerified;
    }

    public get imageUrl(): string | null {
        return this._imageUrl;
    }

    public get imageDocumentId(): string | null {
        return this._imageDocumentId;
    }

    public get culture(): CultureType {
        return this._culture;
    }

    public get workPosition(): string | null {
        return this._workPosition;
    }

    public get phone(): string | null {
        return this._phone;
    }

    public get banned(): boolean {
        return this._banned;
    }

    public get bannedAt(): Date | null {
        return this._bannedAt;
    }

    public updateProfile(input: UpdateProfileInput): Result {
        if (this._email !== input.email) {
            this._email = input.email;
            this._emailVerified = false;
        }

        this._culture = input.culture;
        this._firstName = input.firstName;
        this._lastName = input.lastName;
        this._middleName = input.middleName;
        this._phone = input.phone;
        this._workPosition = input.workPosition;

        return success();
    }

    public changeCulture(culture: CultureType): Result {
        this._culture = culture;

        return success();
    }

    public updateProfileImage(
        input: UpdateProfileImageInput,
    ): UpdateProfileImageResult {
        const oldImageDocumentId = this._imageDocumentId;

        this._imageDocumentId = input.imageDocumentId;
        this._imageUrl = input.imageUrl;

        return {
            domainEvents: [
                UserProfileImageUpdatedEvent.create({
                    newImageDocumentId: input.imageDocumentId,
                    oldImageDocumentId,
                    userId: this._id,
                }),
            ],
        };
    }

    public setBanned(banned: boolean): Result {
        this._banned = banned;
        this._bannedAt = banned ? new Date() : null;

        return success();
    }
}
