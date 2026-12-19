export class DocumentConstant {
  static readonly MAX_BYTES = 10 * 1024 * 1024;
  static readonly MAX_PAGES = 200;
  static readonly MAX_UNPACKED_BYTES = 50 * 1024 * 1024;
  static readonly MAX_ENTRY_BYTES = 20 * 1024 * 1024;
  static readonly MAX_ZIP_ENTRIES = 2000;
  static readonly MAX_TEXT_CHARS = 300000;
  static readonly MIN_LETTERS = 50;
  static readonly MIN_LATIN_SHARE = 0.5;
  static readonly MAX_NAME = 200;
  static readonly EXTENSIONS = ["pdf", "docx"] as const;
  static readonly ACCEPT = ".pdf,.docx";
  static readonly LINK_SECONDS = 60;
  static readonly PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d];
  static readonly ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];
  static readonly OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0];
  static readonly GROUPS: { kind: string; title: string }[] = [
    { kind: "general", title: "General (every patient)" },
    { kind: "surgery", title: "Surgeries" },
    { kind: "condition", title: "Conditions" },
  ];
  static readonly DROPPED = "The connection dropped. Reload the page to see whether the file was added.";
  static readonly BASIC_ONLY = "Only the basic safety questions will be asked.";
  static readonly DEMO_NOTE = "This demo is for made-up patients only. Never upload real patient data.";
}
