// A preview carries its bytes back to the caller and is never kept; a stored
// document is fetched from the blob store by URL. The caller switches on `kind`
// rather than inferring from which field is set.
//
// Lives in the domain so the client-side download button can type its result:
// the application and infrastructure barrels are server-only.
export type PublicationFormPdfExport =
    | {
          readonly kind: "preview";
          readonly fileName: string;
          readonly contentBase64: string;
      }
    | {
          readonly kind: "stored";
          readonly fileName: string;
          readonly downloadUrl: string;
      };
