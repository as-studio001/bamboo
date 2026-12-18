// （2026-10-20）首頁最尾端的單位 LOGO 列（主辦／承辦／參加團隊），存在 content/partners.json。
// logo 留空的單位顯示文字名稱；url 留空就不做成連結。
import partnersData from "../../content/partners.json";

// （2026-11-05）catalog：有填時點 LOGO 不直接開官網，改跳出視窗看型錄（見 PartnerCatalog.tsx）；
// 型錄每頁一張圖，放在 dir 底下，檔名 p01.jpg、p02.jpg…，count 是總頁數
// note：顯示在型錄上方的補充文字，第一行是公司名、其餘是說明
// （2026-12-18）視窗也可以放說明文字＋海報＋施工照（AURO）：text 一段說明、posters 一張一列全寬、photos 兩欄並排，
// 檔名都放在 dir 底下；hint 是滑鼠移到 LOGO 上的提示字（沒填就是「點我看型錄」）。
export type PartnerCatalog = {
  title: string;
  dir: string;
  count: number;
  note?: string;
  hint?: string;
  text?: string;
  posters?: string[];
  photos?: string[];
};
export type Partner = { name: string; logo?: string; url?: string; catalog?: PartnerCatalog };
export type PartnerGroup = { label: string; items: Partner[] };

export const partnerGroups: PartnerGroup[] = (partnersData as { groups?: PartnerGroup[] }).groups ?? [];
