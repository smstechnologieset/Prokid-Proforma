import React from "react";
import { Document, Page, StyleSheet, Text, View, Image } from "@react-pdf/renderer";
import type { CompanyInfo, CustomerInfo } from "../company";

export type PdfItem = {
  lineNo: number;
  description: string;
  specsText?: string | null;
  qty: number;
  unitPrice: number;
  discountPct: number;
  lineTotal: number;
};

export type PdfData = {
  company: CompanyInfo;
  customer: CustomerInfo;
  proforma: {
    refNumber: string;
    issueDate: Date | string;
    validUntil: Date | string;
    vatMode: string;
    vatRate: number;
    currency: string;
    subtotal: number;
    discountTotal: number;
    vatAmount: number;
    total: number;
    deliveryTerms?: string | null;
    paymentTerms?: string | null;
    notes?: string | null;
    createdByName?: string;
  };
  items: PdfItem[];
  poEmail?: string | null;
  logoBuffer?: Buffer | null;
  brandBuffers?: (Buffer | null)[];
};

const ORANGE = "#f5821f";
const ORANGE_DARK = "#dd6b10";
const NAVY = "#1f3355";
const INK = "#111827";
const MUTED = "#4b5563";
const LINE = "#9ca3af";

const money = (n: number) =>
  Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const shortDate = (value: Date | string) => {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
};

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 8.5,
    color: INK,
    paddingTop: 100,
    paddingBottom: 86,
    paddingLeft: 88,
    paddingRight: 30,
  },
  band: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 86,
    backgroundColor: ORANGE,
  },
  bandAccent: {
    position: "absolute",
    top: 78,
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: ORANGE_DARK,
  },
  logoPanel: {
    position: "absolute",
    top: 19,
    left: 30,
    width: 252,
    height: 50,
    backgroundColor: "#ffffff",
    borderRadius: 5,
    paddingVertical: 7,
    paddingHorizontal: 10,
    justifyContent: "center",
  },
  logoImage: { width: "100%", height: 34, objectFit: "contain" },
  bandTagline: {
    position: "absolute",
    top: 34,
    right: 30,
    width: 250,
    textAlign: "right",
    color: "#ffffff",
    fontSize: 8.5,
    fontFamily: "Helvetica-Oblique",
    lineHeight: 1.35,
  },
  brandStrip: {
    position: "absolute",
    left: 24,
    top: 250,
    width: 50,
    alignItems: "center",
  },
  brandLogo: { width: 42, height: 20, objectFit: "contain", marginBottom: 34 },
  customerBlock: { maxWidth: 250 },
  customerName: { fontSize: 10, marginBottom: 3 },
  customerLine: { fontSize: 8.5, color: MUTED, marginBottom: 1.5 },
  refBlock: { alignItems: "flex-end", width: 210 },
  refLine: { fontSize: 9, marginBottom: 4, textAlign: "right" },
  refStrong: { fontFamily: "Helvetica-Bold" },
  titleWrap: { alignItems: "center", marginTop: 12, marginBottom: 8 },
  title: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1.2,
    color: NAVY,
    borderBottomWidth: 1,
    borderBottomColor: NAVY,
    paddingBottom: 2,
  },
  table: {
    marginTop: 4,
  },
  headerRow: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderTopColor: LINE,
    borderLeftColor: LINE,
    borderRightColor: LINE,
    borderBottomColor: LINE,
  },
  row: {
    flexDirection: "row",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 0.7,
    borderLeftColor: LINE,
    borderRightColor: LINE,
    borderBottomColor: LINE,
  },
  th: {
    fontSize: 7.6,
    fontFamily: "Helvetica-Bold",
    paddingVertical: 4,
    paddingHorizontal: 3,
    textAlign: "center",
  },
  td: {
    fontSize: 8,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  cellBorder: { borderRightWidth: 0.7, borderRightColor: LINE },
  num: { textAlign: "center" },
  right: { textAlign: "right" },
  desc: { fontSize: 8, lineHeight: 1.35, fontFamily: "Helvetica-Bold" },
  specs: { fontSize: 7.2, lineHeight: 1.3, color: "#374151", marginTop: 2 },
  totals: { alignSelf: "flex-end", width: 230, marginTop: 10 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2.5,
    paddingHorizontal: 4,
  },
  totalLabel: { fontSize: 8.2, color: MUTED },
  totalValue: { fontSize: 8.2, fontFamily: "Helvetica-Bold" },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    paddingHorizontal: 4,
    marginTop: 2,
    borderTopWidth: 1,
    borderTopColor: NAVY,
    backgroundColor: "#fff7ed",
  },
  grandLabel: { fontSize: 9.5, fontFamily: "Helvetica-Bold", color: NAVY },
  grandValue: { fontSize: 9.5, fontFamily: "Helvetica-Bold", color: NAVY },
  notes: { marginTop: 10 },
  bullet: { flexDirection: "row", marginBottom: 2.5 },
  bulletDot: { width: 9, fontSize: 8, color: INK },
  bulletText: { flex: 1, fontSize: 8.3, lineHeight: 1.4, color: INK },
  thankYou: { marginTop: 12, fontSize: 8.3, color: INK },
  signature: { marginTop: 18, marginLeft: 300 },
  signatureLabel: { fontSize: 8.3, color: MUTED, marginBottom: 16 },
  signatureName: { fontSize: 9, fontFamily: "Helvetica-Bold" },
  signatureTitle: { fontSize: 8.3, color: MUTED, marginTop: 2 },
  freeNote: { marginTop: 8, fontSize: 7.8, color: MUTED, fontFamily: "Helvetica-Oblique" },
  footer: {
    position: "absolute",
    left: 88,
    right: 30,
    bottom: 26,
    borderTopWidth: 0.7,
    borderTopColor: "#d1d5db",
    paddingTop: 5,
    alignItems: "center",
  },
  footerLine: { fontSize: 6.6, color: "#4b5563", textAlign: "center", lineHeight: 1.35 },
  pageNumber: {
    position: "absolute",
    right: 30,
    bottom: 12,
    fontSize: 6.5,
    color: "#9ca3af",
  },
});

export function ProformaDocument({ data }: { data: PdfData }) {
  const { company, customer, proforma, items } = data;
  const currency = proforma.currency || "ETB";

  const vatLine =
    proforma.vatMode === "INCLUSIVE"
      ? `All Prices are including ${proforma.vatRate}% VAT`
      : proforma.vatMode === "NONE"
        ? "VAT is not included in this proforma"
        : `Please Add ${proforma.vatRate}% VAT`;

  const paymentLines = (proforma.paymentTerms || "").split("\n").filter((line) => line.trim());

  return (
    <Document
      title={`Proforma ${proforma.refNumber}`}
      author={company.name}
      subject={`Proforma invoice ${proforma.refNumber} for ${customer.name}`}
      creator="ProKidTek Proforma System"
    >
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.band} fixed />
        <View style={styles.bandAccent} fixed />
        <View style={styles.logoPanel} fixed>
          {data.logoBuffer ? (
            // eslint-disable-next-line jsx-a11y/alt-text
            <Image style={styles.logoImage} src={data.logoBuffer as unknown as string} />
          ) : (
            <Text style={{ fontSize: 14, fontFamily: "Helvetica-Bold", color: ORANGE }}>
              PRO-KIDTEK
            </Text>
          )}
        </View>
        <Text style={styles.bandTagline} fixed>
          {company.tagline}
        </Text>

        <View style={styles.brandStrip} fixed>
          {(data.brandBuffers || []).map((buffer, index) =>
            buffer ? (
              <Image
                key={index}
                style={styles.brandLogo}
                src={buffer as unknown as string}
              />
            ) : null,
          )}
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <View style={styles.customerBlock}>
            <Text style={styles.customerName}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>Customer Name:- </Text>
              {customer.name}
            </Text>
            {customer.city ? <Text style={styles.customerLine}>{customer.city}</Text> : null}
            {customer.address ? <Text style={styles.customerLine}>{customer.address}</Text> : null}
            {customer.tin ? (
              <Text style={styles.customerLine}>TIN: {customer.tin}</Text>
            ) : null}
            {customer.phone ? (
              <Text style={styles.customerLine}>Tel: {customer.phone}</Text>
            ) : null}
          </View>

          <View style={styles.refBlock}>
            <Text style={styles.refLine}>
              <Text style={styles.refStrong}>Ref: </Text>
              {proforma.refNumber}
            </Text>
            <Text style={styles.refLine}>
              <Text style={styles.refStrong}>Date: </Text>
              {shortDate(proforma.issueDate)}
            </Text>
            <Text style={styles.refLine}>
              <Text style={styles.refStrong}>Valid until: </Text>
              {shortDate(proforma.validUntil)}
            </Text>
          </View>
        </View>

        <View style={styles.titleWrap}>
          <Text style={styles.title}>PROFORMA INVOICE</Text>
        </View>

        <View style={styles.table}>
          <View style={styles.headerRow} fixed>
            <Text style={[styles.th, styles.cellBorder, { width: "5%" }]}>No</Text>
            <Text style={[styles.th, styles.cellBorder, { width: "52%" }]}>Description</Text>
            <Text style={[styles.th, styles.cellBorder, { width: "7%" }]}>QTY</Text>
            <Text style={[styles.th, styles.cellBorder, { width: "18%" }]}>Unit Price</Text>
            <Text style={[styles.th, { width: "18%" }]}>Total prices</Text>
          </View>

          {items.map((item) => (
            <View key={item.lineNo} style={styles.row} wrap={false}>
              <Text style={[styles.td, styles.cellBorder, styles.num, { width: "5%" }]}>
                {item.lineNo}
              </Text>
              <View style={[styles.cellBorder, { width: "52%", paddingVertical: 4, paddingHorizontal: 4 }]}>
                <Text style={styles.desc}>{item.description}</Text>
                {item.specsText ? <Text style={styles.specs}>{item.specsText}</Text> : null}
              </View>
              <Text style={[styles.td, styles.cellBorder, styles.num, { width: "7%" }]}>
                {item.qty}
              </Text>
              <Text style={[styles.td, styles.cellBorder, styles.right, { width: "18%" }]}>
                {money(item.unitPrice)}
              </Text>
              <Text style={[styles.td, styles.right, { width: "18%" }]}>
                {money(item.lineTotal)}
              </Text>
            </View>
          ))}
        </View>

        <View wrap={false}>
          <View style={styles.totals}>
          {proforma.discountTotal > 0 ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Discount</Text>
              <Text style={styles.totalValue}>- {money(proforma.discountTotal)}</Text>
            </View>
          ) : null}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>
              {proforma.vatMode === "INCLUSIVE" ? "Subtotal (excl. VAT)" : "Subtotal"}
            </Text>
            <Text style={styles.totalValue}>{money(proforma.subtotal)}</Text>
          </View>
          {proforma.vatMode === "NONE" ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>VAT</Text>
              <Text style={styles.totalValue}>Not included</Text>
            </View>
          ) : (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>VAT ({proforma.vatRate}%)</Text>
              <Text style={styles.totalValue}>{money(proforma.vatAmount)}</Text>
            </View>
          )}
          <View style={styles.grandRow}>
            <Text style={styles.grandLabel}>TOTAL ({currency})</Text>
            <Text style={styles.grandValue}>{money(proforma.total)}</Text>
          </View>
        </View>

        {proforma.notes ? <Text style={styles.freeNote}>{proforma.notes}</Text> : null}

        <View style={styles.notes}>
          <View style={styles.bullet}>
            <Text style={styles.bulletDot}>•</Text>
            <Text style={styles.bulletText}>{vatLine}</Text>
          </View>
          {proforma.deliveryTerms ? (
            <View style={styles.bullet}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>{proforma.deliveryTerms}</Text>
            </View>
          ) : null}
          {paymentLines.map((line, index) => (
            <View style={styles.bullet} key={index}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>{line.replace(/^•\s*/, "")}</Text>
            </View>
          ))}
          {company.bankAccount ? (
            <View style={styles.bullet}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>
                Bank Account :- {company.bankAccount} {company.bankName}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.thankYou}>
          Thank you and looking forward to a productive working relationship.
        </Text>

        <View style={styles.signature}>
          <Text style={styles.signatureLabel}>Best Regards,</Text>
          <Text style={styles.signatureName}>{company.signatureName}</Text>
          <Text style={styles.signatureTitle}>{company.signatureTitle}</Text>
        </View>
        </View>

        <View style={styles.footer} fixed>
          <Text style={styles.footerLine}>Address:- {company.address1}</Text>
          <Text style={styles.footerLine}>{company.address2}</Text>
          <Text style={styles.footerLine}>
            Tel: {company.phone1}
            {company.phone2 ? `, ${company.phone2}` : ""}
            {company.fax ? ` Fax: ${company.fax}` : ""}
          </Text>
          <Text style={styles.footerLine}>
            Vat No. {company.vatNumber} Tin No. {company.tin}
            {company.website ? ` · ${company.website}` : ""}
          </Text>
          {data.poEmail ? (
            <Text style={styles.footerLine}>Purchase orders: {data.poEmail}</Text>
          ) : null}
        </View>

        <Text
          style={styles.pageNumber}
          fixed
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
        />
      </Page>
    </Document>
  );
}
