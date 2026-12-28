declare module "svg-to-pdfkit" {
  interface Options {
    width: number; height: number;
    /** The file of the font to use. */
    fontCallback: (family: string, bold: boolean) => string;
    imageCallback: (link: string) => string;
    documentCallback: (file: string) => string[];
    warningCallback: (warning: string) => void;
  }
  export default function SVGtoPDF(doc: PDFKit.PDFDocument, svg: string, x: number, y: number, options: Options): void;
}
