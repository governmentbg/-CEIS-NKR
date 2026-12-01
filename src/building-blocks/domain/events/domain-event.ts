type JsonPrimitive = string | number | boolean | null;

type JsonValue =
    | JsonPrimitive
    | { readonly [key: string]: JsonValue }
    | readonly JsonValue[];

export type DomainEventPayload = {
    readonly [key: string]: JsonValue;
};

export interface DomainEvent<
    TPayload extends DomainEventPayload = DomainEventPayload,
    TType extends string = string,
> {
    readonly type: TType;
    readonly payload: TPayload;
}

export type DomainEventDefinition<
    TType extends string,
    TPayload extends DomainEventPayload,
> = {
    readonly type: TType;
    create(payload: TPayload): DomainEvent<TPayload, TType>;
};

export type DomainEventFromDefinition<
    TDefinition extends DomainEventDefinition<string, DomainEventPayload>,
> = ReturnType<TDefinition["create"]>;

export function defineDomainEvent<const TType extends string>(
    type: TType,
): <TPayload extends DomainEventPayload>() => DomainEventDefinition<
    TType,
    TPayload
> {
    return function createDomainEventDefinition<
        TPayload extends DomainEventPayload,
    >(): DomainEventDefinition<TType, TPayload> {
        return {
            type,
            create(payload: TPayload): DomainEvent<TPayload, TType> {
                return {
                    type,
                    payload,
                };
            },
        };
    };
}
