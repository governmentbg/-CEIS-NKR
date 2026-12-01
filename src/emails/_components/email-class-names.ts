/**
 * Shared Tailwind class strings for email templates. React Email's runtime
 * `<Tailwind>` inlines these utilities into `style` attributes, so reusing
 * named constants (rather than CSS `@apply`, which has no compiler in the email
 * render path) keeps repeated styling in one place.
 */

const tw = String.raw;

export const emailBodyText = tw`m-0 mb-3 font-semibold text-base text-blacks-700 leading-6`;

export const emailLink = tw`break-all font-bold text-blue-500`;

export const emailButton = tw`
mt-4.5 inline-block bg-orange-500 px-5 rounded py-2.5
font-medium text-base text-blue-900 no-underline
`;

export const emailSectionHeading = tw`m-0 mb-3 mt-6 font-bold text-base text-blue-500 leading-6`;

export const emailTable = tw`w-full border-collapse`;

export const emailTableNameCell = tw`border-0 border-b border-solid border-blue-100 px-0 py-2.5 text-left align-middle text-blacks-700 text-sm`;

export const emailTableLinkCell = tw`border-0 border-b border-solid border-blue-100 px-0 py-2.5 text-right align-middle text-sm`;

export const emailTableStackedNameCell = tw`border-0 px-0 pt-2.5 pb-1 text-left align-middle text-blacks-700 text-sm`;

export const emailTableStackedLinkCell = tw`border-0 border-b border-solid border-blue-100 px-0 pt-0 pb-2.5 text-left align-middle text-sm`;
