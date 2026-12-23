export interface SponsorBrand {
  id: string;
  name: string;
  category: string;
  about: string;
  logo: string;
  mark: string;
}

export interface SponsorDeal {
  id: string;
  brandId: string;
  sponsor: string;
  logo: string;
  image: string;
  headline: string;
  title: string;
  desc: string;
}

export const SPONSOR_BRANDS: SponsorBrand[] = [
  {
    id: 'luma',
    name: 'Luma Brew',
    category: 'Cafe & Specialty Coffee',
    about: 'เมล็ดกาแฟคั่วพิเศษจากดอยช้าง พร้อมสาขาทั่วกรุงเทพฯ และปริมณฑล',
    logo: '/images/sponsors/logo-luma-brew.svg',
    mark: '/images/sponsors/mark-luma-brew.svg',
  },
  {
    id: 'orbit',
    name: 'Orbit Sound',
    category: 'Audio & Smart Gadgets',
    about: 'อุปกรณ์เสียงไร้สายและเครื่องเสียงสำหรับคนทำงานยุคใหม่',
    logo: '/images/sponsors/logo-orbit-sound.svg',
    mark: '/images/sponsors/mark-orbit-sound.svg',
  },
  {
    id: 'nova',
    name: 'Nova Residence',
    category: 'Hospitality & Wellness',
    about: 'โรงแรมบูทีคและเวลเนสสปาระดับพรีเมียมในเครือพันธมิตร ELITE 11',
    logo: '/images/sponsors/logo-nova-residence.svg',
    mark: '/images/sponsors/mark-nova-residence.svg',
  },
  {
    id: 'peak',
    name: 'Peak Motors',
    category: 'Automotive Service',
    about: 'ศูนย์บริการดูแลรถยนต์และฟิล์มกรองแสงมาตรฐานสากล',
    logo: '/images/sponsors/logo-peak-motors.svg',
    mark: '/images/sponsors/mark-peak-motors.svg',
  },
];

export const SPONSOR_DEALS: SponsorDeal[] = [
  {
    id: 'sp-1',
    brandId: 'luma',
    sponsor: 'Luma Brew',
    logo: '/images/sponsors/logo-luma-brew.svg',
    image: '/images/home/unsplash_hEC6zxdFF0M.webp',
    headline: 'ลด 20%',
    title: 'กาแฟและเครื่องดื่มทุกเมนู',
    desc: 'แสดงคูปองที่หน้าร้าน ใช้ได้ทุกสาขา',
  },
  {
    id: 'sp-2',
    brandId: 'orbit',
    sponsor: 'Orbit Sound',
    logo: '/images/sponsors/logo-orbit-sound.svg',
    image: '/images/home/unsplash_PLH1lwjWvVg.webp',
    headline: '฿2,490',
    title: 'หูฟังไร้สายตัดเสียงรบกวน',
    desc: 'จากปกติ ฿3,990 จำกัด 1 ชิ้น/สมาชิก',
  },
  {
    id: 'sp-3',
    brandId: 'luma',
    sponsor: 'Luma Brew',
    logo: '/images/sponsors/logo-luma-brew.svg',
    image: '/images/home/unsplash_hEC6zxdFF0M.webp',
    headline: 'ฟรี',
    title: 'ครัวซองต์ 1 ชิ้น เมื่อซื้อเครื่องดื่มแก้วใหญ่',
    desc: 'ใช้ได้ทุกสาขา วันละ 1 สิทธิ์',
  },
  {
    id: 'sp-4',
    brandId: 'orbit',
    sponsor: 'Orbit Sound',
    logo: '/images/sponsors/logo-orbit-sound.svg',
    image: '/images/home/unsplash_PLH1lwjWvVg.webp',
    headline: '฿1,290',
    title: 'ลำโพงบลูทูธพกพา กันน้ำ',
    desc: 'จากปกติ ฿2,190 จำกัด 1 ชิ้น/สมาชิก',
  },
  {
    id: 'sp-5',
    brandId: 'nova',
    sponsor: 'Nova Residence',
    logo: '/images/sponsors/logo-nova-residence.svg',
    image: '/images/home/Maldives-Davilsnap-Day2-3_220-scaled.webp',
    headline: 'ลด 30%',
    title: 'ห้องพัก Deluxe พร้อมอาหารเช้า',
    desc: 'เข้าพักได้ถึง 31 มี.ค. 2027',
  },
  {
    id: 'sp-6',
    brandId: 'nova',
    sponsor: 'Nova Residence',
    logo: '/images/sponsors/logo-nova-residence.svg',
    image: '/images/home/Maldives-Davilsnap-Day2-3_461-scaled.webp',
    headline: '฿990',
    title: 'Spa & Wellness Package 90 นาที',
    desc: 'จากปกติ ฿2,400 จองล่วงหน้า 1 วัน',
  },
  {
    id: 'sp-7',
    brandId: 'peak',
    sponsor: 'Peak Motors',
    logo: '/images/sponsors/logo-peak-motors.svg',
    image: '/images/home/KIM05966-scaled.webp',
    headline: 'ฟรี',
    title: 'ตรวจเช็กสภาพรถ 20 รายการ',
    desc: 'พร้อมล้างรถฟรี เมื่อนัดหมายล่วงหน้า',
  },
  {
    id: 'sp-8',
    brandId: 'peak',
    sponsor: 'Peak Motors',
    logo: '/images/sponsors/logo-peak-motors.svg',
    image: '/images/home/DSC00451-scaled.webp',
    headline: 'ลด 15%',
    title: 'อุปกรณ์ตกแต่งและฟิล์มกรองแสง',
    desc: 'ทุกศูนย์บริการ ถึง 31 มี.ค. 2027',
  },
];

const REDEMPTIONS_KEY = 'yfti_redemptions';

export function readClaimedSponsorIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(REDEMPTIONS_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.map((r: { privilegeId?: string }) => String(r.privilegeId || ''));
  } catch {
    return [];
  }
}

export function findSponsorDeal(id: string): SponsorDeal | undefined {
  return SPONSOR_DEALS.find((d) => d.id === id);
}

export function findSponsorBrand(id: string): SponsorBrand | undefined {
  return SPONSOR_BRANDS.find((b) => b.id === id);
}

/** A redemption as kept in localStorage (mirror of the server record). */
export interface LocalRedemption {
  id: string;
  privilegeId: string;
  title: string;
  merchant: string;
  discountLabel?: string;
  points: number;
  code: string;
  redeemedAt: string;
}

export function readLocalRedemption(privilegeId: string): LocalRedemption | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = JSON.parse(localStorage.getItem(REDEMPTIONS_KEY) || '[]');
    if (!Array.isArray(raw)) return null;
    return (raw as LocalRedemption[]).find((r) => r.privilegeId === privilegeId) || null;
  } catch {
    return null;
  }
}

/** Keep a local copy so the history tab and "show code" work offline; replaces any same-code entry. */
export function mirrorRedemption(record: LocalRedemption): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = JSON.parse(localStorage.getItem(REDEMPTIONS_KEY) || '[]');
    const list = (Array.isArray(raw) ? raw : []).filter(
      (r: LocalRedemption) => r.code !== record.code
    );
    localStorage.setItem(REDEMPTIONS_KEY, JSON.stringify([record, ...list]));
  } catch {}
}

/** New (unsaved) claim record for a sponsor deal: free, code YFTI-SP-xxxx. */
export function newSponsorClaim(deal: SponsorDeal): LocalRedemption {
  return {
    id: `sp-${Date.now()}`,
    privilegeId: deal.id,
    title: `${deal.headline} ${deal.title}`,
    merchant: deal.sponsor,
    discountLabel: deal.headline,
    points: 0,
    code: `YFTI-SP-${Math.random().toString(36).substring(2, 6).toUpperCase()}${Math.floor(1000 + Math.random() * 9000)}`,
    redeemedAt: new Date().toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
  };
}
