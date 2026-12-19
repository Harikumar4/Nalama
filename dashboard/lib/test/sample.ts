import JSZip from "jszip";

export class SampleFile {
  static readonly ENGLISH =
    "After your knee surgery you should keep the wound clean and dry. If you have a fever, or if the wound is red and warm, call the nurse as soon as you can. Take your medicines with food, and do not skip any of the doses that the doctor has given to you. ".repeat(4);
  static readonly FRENCH =
    "Apres votre operation du genou, vous devez garder la plaie propre et seche. Si vous avez de la fievre, appelez le service des soins des que possible. Prenez vos medicaments pendant les repas et ne sautez aucune dose prescrite par le medecin. ".repeat(4);
  static readonly MEDICINES =
    "Tab Paracetamol 500 mg - 1 tab SOS - max 4/day\nTab Pantoprazole 40 mg - 1 OD - before food\nTab Aspirin 75 mg - 1 OD - after dinner\nCap Amoxicillin 500 mg - 1 TDS x 5 d\nInj Enoxaparin 40 mg SC OD x 14 d\nTab Metformin 500 mg BD\nTab Atorvastatin 10 mg HS\nSyp Lactulose 10 ml HS";
  static readonly BULLETS =
    "Knee replacement: home care\n- Ice 20 min, 4x/day\n- Walker 6 wks\n- Physio: ankle pumps, quad sets, SLR\n- Wound: keep dry, no creams\n- Red flags: fever >100.4 F, calf pain, swelling, pus, bleeding\n- Review: OPD day 14, suture removal";
  static readonly TAMIL = "அறுவை சிகிச்சைக்குப் பிறகு காயத்தை சுத்தமாகவும் உலர்வாகவும் வைத்திருக்க வேண்டும். காய்ச்சல் இருந்தால் செவிலியரை அழைக்கவும். ".repeat(8);

  static pdf(pages: (string | null)[], encrypted = false): Uint8Array {
    const objects: string[] = [];
    const kids = pages.map((_, index) => `${4 + index * 2} 0 R`).join(" ");
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`;
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
    pages.forEach((text, index) => {
      const content = text === null ? "" : `BT /F1 10 Tf 20 750 Td (${text.replace(/[()\\]/g, "")}) Tj ET`;
      objects[4 + index * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + index * 2} 0 R >>`;
      objects[5 + index * 2] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
    });
    const encryptId = objects.length;
    if (encrypted) objects[encryptId] = `<< /Filter /Standard /V 1 /R 2 /O <${"11".repeat(32)}> /U <${"22".repeat(32)}> /P -4 >>`;
    let out = "%PDF-1.4\n";
    const offsets: number[] = [];
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = out.length;
      out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xref = out.length;
    out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
    const extra = encrypted ? ` /Encrypt ${encryptId} 0 R /ID [<${"33".repeat(16)}> <${"33".repeat(16)}>]` : "";
    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R${extra} >>\nstartxref\n${xref}\n%%EOF`;
    return new TextEncoder().encode(out);
  }

  static async docxLying(text: string, realBytes: number): Promise<Uint8Array> {
    const bytes = await SampleFile.docx(text, realBytes);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const marker = new TextEncoder().encode("word/padding.bin");
    const find = (signature: number, from: number): number => {
      for (let at = from; at < bytes.length - 4; at++) if (view.getUint32(at, true) === signature && marker.every((value, index) => bytes[at + (signature === 0x04034b50 ? 30 : 46) + index] === value)) return at;
      return -1;
    };
    const local = find(0x04034b50, 0);
    const central = find(0x02014b50, 0);
    view.setUint32(local + 22, 1024, true);
    view.setUint32(central + 24, 1024, true);
    return bytes;
  }

  static async docx(text: string, extraBytes = 0): Promise<Uint8Array> {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file("_rels/.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`);
    if (extraBytes > 0) zip.file("word/padding.bin", "A".repeat(extraBytes));
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }

  static plain(zipEntries: Record<string, string>): Promise<Uint8Array> {
    const zip = new JSZip();
    for (const [name, content] of Object.entries(zipEntries)) zip.file(name, content);
    return zip.generateAsync({ type: "uint8array" });
  }
}
