declare module "pdfjs-dist/legacy/pdf" {
  export function getDocument(params: { data: Uint8Array; verbosity?: number }): {
    promise: Promise<{
      numPages: number;
      getPage: (pageNumber: number) => Promise<{
        getTextContent: () => Promise<{ items: Array<{ str?: string; transform?: number[]; hasEOL?: boolean }> }>;
      }>;
      cleanup?: () => Promise<void>;
    }>;
  };
}
