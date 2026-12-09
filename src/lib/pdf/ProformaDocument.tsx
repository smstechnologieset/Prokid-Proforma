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

const INK = "#111827";
const MUTED = "#374151";
const BORDER = "#111827";
const LINK = "#1d4ed8";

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
    fontSize: 8.8,
    color: INK,
    paddingTop: 28,
    paddingBottom: 38,
    paddingLeft: 86,
    paddingRight: 28,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginLeft: -58,
    marginBottom: 14,
  },
  logoWrap: {
    width: 245,
    paddingTop: 2,
    justifyContent: "flex-start",
  },
  logoImage: { width: 235, height: 74, objectFit: "contain" },
  companyBlock: {
    width: 268,
    paddingLeft: 10,
  },
  companyName: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    textDecoration: "underline",
    color: INK,
    marginBottom: 6,
  },
  companyLine: {
    fontSize: 8.3,
    fontFamily: "Helvetica-Bold",
    color: INK,
    lineHeight: 1.48,
  },
  linkLabel: {
    fontSize: 8.3,
    fontFamily: "Helvetica-Bold",
    color: INK,
    lineHeight: 1.48,
  },
  linkValue: {
    fontSize: 8.3,
    fontFamily: "Helvetica-Bold",
    color: LINK,
    textDecoration: "underline",
  },
  brandStrip: {
    position: "absolute",
    left: 20,
    top: 268,
    width: 52,
    alignItems: "center",
  },
  brandLogo: { width: 42, height: 20, objectFit: "contain", marginBottom: 28 },
  refBlock: {
    alignItems: "flex-end",
    marginBottom: 4,
  },
  refLine: {
    fontSize: 8.8,
    fontFamily: "Helvetica-Bold",
    color: INK,
    marginBottom: 3,
    textAlign: "right",
  },
  customerBlock: {
    maxWidth: 320,
    marginBottom: 8,
  },
  customerName: {
    fontSize: 10,
    color: INK,
    marginBottom: 3,
  },
  customerLine: {
    fontSize: 9,
    color: INK,
    marginBottom: 2,
  },
  titleWrap: {
    alignItems: "center",
    marginTop: 6,
    marginBottom: 8,
  },
  title: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.6,
    color: INK,
    textDecoration: "underline",
  },
  table: {
    marginTop: 2,
  },
  headerRow: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderTopWidth: 0.9,
    borderLeftWidth: 0.9,
    borderRightWidth: 0.9,
    borderBottomWidth: 0.9,
    borderColor: BORDER,
  },
  row: {
    flexDirection: "row",
    borderLeftWidth: 0.9,
    borderRightWidth: 0.9,
    borderBottomWidth: 0.9,
    borderColor: BORDER,
  },
  th: {
    fontSize: 8.3,
    fontFamily: "Helvetica-Bold",
    paddingVertical: 4,
    paddingHorizontal: 4,
    textAlign: "center",
    color: INK,
  },
  td: {
    fontSize: 8.3,
    paddingVertical: 4,
    paddingHorizontal: 5,
    color: INK,
  },
  tdBold: {
    fontSize: 8.3,
    fontFamily: "Helvetica-Bold",
    paddingVertical: 4,
    paddingHorizontal: 5,
    color: INK,
  },
  cellBorder: { borderRightWidth: 0.9, borderRightColor: BORDER },
  num: { textAlign: "center" },
  right: { textAlign: "right" },
  descCell: {
    width: "52%",
    paddingVertical: 4,
    paddingHorizontal: 5,
  },
  desc: { fontSize: 8.3, lineHeight: 1.35, fontFamily: "Helvetica-Bold", color: INK },
  specsWrap: { marginTop: 2 },
  specLine: { fontSize: 8, lineHeight: 1.32, color: INK },
  totals: { alignSelf: "flex-end", width: 225, marginTop: 8 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2.5,
    paddingHorizontal: 4,
  },
  totalLabel: { fontSize: 8.3, color: MUTED },
  totalValue: { fontSize: 8.3, fontFamily: "Helvetica-Bold", color: INK },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4.5,
    paddingHorizontal: 4,
    marginTop: 2,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#f9fafb",
  },
  grandLabel: { fontSize: 9.2, fontFamily: "Helvetica-Bold", color: INK },
  grandValue: { fontSize: 9.2, fontFamily: "Helvetica-Bold", color: INK },
  notes: { marginTop: 10 },
  bullet: { flexDirection: "row", marginBottom: 2.5 },
  bulletDot: { width: 12, fontSize: 8.5, color: INK },
  bulletText: { flex: 1, fontSize: 8.5, lineHeight: 1.38, color: INK },
  thankYou: { marginTop: 12, fontSize: 8.5, color: INK },
  signature: { marginTop: 18, alignSelf: "flex-end", width: 170 },
  signatureLabel: { fontSize: 8.5, color: INK, marginBottom: 14 },
  signatureName: { fontSize: 8.8, fontFamily: "Helvetica-Bold", color: INK },
  signatureTitle: { fontSize: 8.5, color: INK, marginTop: 2 },
  freeNote: { marginTop: 8, fontSize: 8, color: MUTED, fontFamily: "Helvetica-Oblique" },
  pageNumber: {
    position: "absolute",
    right: 28,
    bottom: 14,
    fontSize: 7,
    color: "#6b7280",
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
  const telLine = [company.phone1, company.phone2].filter(Boolean).join(", ");

  return (
    <Document
      title={`Proforma ${proforma.refNumber}`}
      author={company.name}
      subject={`Proforma invoice ${proforma.refNumber} for ${customer.name}`}
      creator="ProKidTek Proforma System"
    >
      <Page size="A4" style={styles.page} wrap>
        {/* Top header — Page 1 only */}
        <View style={styles.header}>
          <View style={styles.logoWrap}>
            {data.logoBuffer ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image style={styles.logoImage} src={data.logoBuffer as unknown as string} />
            ) : (
              <Text style={{ fontSize: 16, fontFamily: "Helvetica-Bold", color: "#f5821f" }}>
                PRO-KIDTEK
              </Text>
            )}
          </View>

          <View style={styles.companyBlock}>
            <Text style={styles.companyName}>{company.legalName || company.name}</Text>
            {telLine ? <Text style={styles.companyLine}>Tel: {telLine}</Text> : null}
            {company.fax ? <Text style={styles.companyLine}>Fax: {company.fax}</Text> : null}
            {company.tin ? <Text style={styles.companyLine}>TIN: {company.tin}</Text> : null}
            {company.vatNumber ? (
              <Text style={styles.companyLine}>VAT: {company.vatNumber}</Text>
            ) : null}
            {company.address1 ? <Text style={styles.companyLine}>{company.address1}</Text> : null}
            {company.address2 ? <Text style={styles.companyLine}>{company.address2}</Text> : null}
            {company.email ? (
              <Text style={styles.linkLabel}>
                Email: <Text style={styles.linkValue}>{company.email}</Text>
              </Text>
            ) : null}
            {company.website ? (
              <Text style={styles.linkLabel}>
                Website: <Text style={styles.linkValue}>{company.website}</Text>
              </Text>
            ) : null}
          </View>
        </View>

        {/* Left brand strip — Page 1 only */}
        <View style={styles.brandStrip}>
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

        {/* Ref / Date / Valid until */}
        <View style={styles.refBlock}>
          <Text style={styles.refLine}>Ref: {proforma.refNumber}</Text>
          <Text style={styles.refLine}>Date:- {shortDate(proforma.issueDate)}</Text>
          <Text style={styles.refLine}>Valid until: {shortDate(proforma.validUntil)}</Text>
        </View>

        {/* Customer */}
        <View style={styles.customerBlock}>
          <Text style={styles.customerName}>
            Customer Name: - {customer.name}
          </Text>
          {customer.city ? <Text style={styles.customerLine}>{customer.city}</Text> : null}
          {customer.address ? <Text style={styles.customerLine}>{customer.address}</Text> : null}
          {customer.tin ? <Text style={styles.customerLine}>TIN: {customer.tin}</Text> : null}
          {customer.phone ? <Text style={styles.customerLine}>Tel: {customer.phone}</Text> : null}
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
            <Text style={[styles.th, { width: "18%" }]}>Total Price</Text>
          </View>

          {items.map((item) => {
            const specLines = (item.specsText || "")
              .split(/\r?\n/)
              .map((line) => line.trimEnd())
              .filter((line) => line.trim().length > 0);

            return (
              <View key={item.lineNo} style={styles.row}>
                <Text style={[styles.tdBold, styles.cellBorder, styles.num, { width: "5%" }]}>
                  {item.lineNo}
                </Text>
                <View style={[styles.descCell, styles.cellBorder]}>
                  <Text style={styles.desc}>{item.description}</Text>
                  {specLines.length ? (
                    <View style={styles.specsWrap}>
                      {specLines.map((line, idx) => (
                        <Text key={idx} style={styles.specLine}>
                          {line}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.tdBold, styles.cellBorder, styles.num, { width: "7%" }]}>
                  {item.qty}
                </Text>
                <Text style={[styles.tdBold, styles.cellBorder, styles.right, { width: "18%" }]}>
                  {money(item.unitPrice)}
                </Text>
                <Text style={[styles.tdBold, styles.right, { width: "18%" }]}>
                  {money(item.lineTotal)}
                </Text>
              </View>
            );
          })}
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

        <Text
          style={styles.pageNumber}
          fixed
          render={({ pageNumber, totalPages }) =>
            totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : ""
          }
        />
      </Page>
    </Document>
  );
}
