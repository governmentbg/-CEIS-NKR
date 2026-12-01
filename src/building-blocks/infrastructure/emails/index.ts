export {
    createEmailClient,
    type EmailAddress,
    type EmailAddressObject,
    type EmailAttachment,
    type EmailClient,
    type EmailClientAuthentication,
    type EmailClientConfiguration,
    type SendEmailMessage,
    type SendEmailResult,
} from "./email-client";
export {
    type RenderEmailTemplateInput,
    type RenderedEmailTemplate,
    renderEmailTemplate,
} from "./email-renderer";
export {
    type EmailService,
    type EmailServiceConfiguration,
    getEmailService,
    type SendTemplatedEmailInput,
} from "./email-service";
