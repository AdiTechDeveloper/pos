import React from "react";
import { hasFeature } from "../utils/hasFeature";
import { PiKeyReturnBold, PiWallet } from "react-icons/pi";
import { Sparkles } from "lucide-react";
import {
  IoCubeOutline,
  IoImagesOutline,
  IoReceiptOutline,
  IoCartOutline,
  IoPricetagsOutline,
  IoDesktopOutline,
  IoGridOutline,
  IoStorefrontOutline,
  IoWalletOutline,
  IoPrintOutline,
  IoExitOutline,
  IoPeopleOutline,
  IoCashOutline,
  IoBagHandleOutline,
  IoSettingsOutline,
} from "react-icons/io5";

// Menu pages for the sidebar and the header search. Each list is filtered
// by role and by the store's features.

export const reportLinks = [
  {
    name: "Stock Summary",
    path: "/reports/stock-summary",
    feature: "reports_stock",
  },
  {
    name: "Purchase Summary",
    path: "/reports/purchase-summary",
    feature: "reports_purchase",
  },
  {
    name: "Sales Analytics",
    path: "/reports/sales-analytics",
    feature: "reports_sales",
  },
  {
    name: "GST Output",
    path: "/reports/gst-output-sales",
    feature: "reports_gst",
  },
  {
    name: "GSTR - 3B",
    path: "/reports/GSTR3B",
    feature: "reports_gst",
  },
  {
    name: "GSTR1 Summary",
    path: "/reports/GSTR1-Summary",
    feature: "reports_gst",
  },
  {
    name: "Price Override Summary",
    path: "/reports/price-override",
    feature: "price_override",
  },
  {
    name: "Sales Report",
    path: "/reports/sales-report",
    feature: "reports_sales",
  },
  {
    name: "Purchase Report",
    path: "/reports/purchase-report",
    feature: "reports_purchase",
  },
  {
    name: "Financial Report",
    path: "/reports/financial-report",
    feature: "reports_financial",
  },
  {
    name: "Shift History Report",
    path: "/reports/shift-report",
    feature: "reports_shift",
  },
  {
    name: "Stock Expiry",
    path: "/reports/stock-expiry-report",
    feature: "stock_alerts",
  },
  {
    name: "Prescription Register",
    path: "/reports/prescription-register",
    feature: "pharmacy",
  },
  {
    name: "Supplier Tracking",
    path: "/supplier-tracking",
    feature: "reports_suplier",
  },
  {
    name: "Daily WhatsApp Report",
    path: "/reports/daily-report-whatsapp",
    feature: "daily_report",
  },
];

const sharedMenuItems = [
  {
    name: "Categories",
    path: "/category",
    icon: <IoGridOutline size={20} />,
  },
  {
    name: "Brands",
    path: "/brand",
    icon: <IoPricetagsOutline size={20} />,
  },
  {
    name: "GST Rates",
    path: "/gst-rates",
    icon: <IoWalletOutline size={20} />,
    feature: "gst_rates",
  },
  {
    name: "Suppliers",
    path: "/suppliers",
    icon: <IoStorefrontOutline size={20} />,
    feature: "suppliers",
  },
  {
    name: "Products",
    path: "/product",
    icon: <IoCubeOutline size={20} />,
    feature: "products",
  },
  {
    name: "Bulk Images & Details",
    path: "/product-bulk-details",
    icon: <IoImagesOutline size={20} />,
    feature: "products",
  },
  {
    name: "Expenses",
    path: "/expenses",
    icon: <IoCashOutline size={20} />,
  },
  {
    name: "Print Barcode",
    path: "/print-barcode",
    icon: <IoPrintOutline size={20} />,
    feature: "products",
  },
  {
    name: "Expired Products",
    path: "/expired-products",
    icon: <IoExitOutline size={20} />,
    feature: "stock_alerts",
  },
  {
    name: "Purchase Bills",
    path: "/purchase-bill",
    icon: <IoReceiptOutline size={20} />,
    feature: "purchase_bills",
  },
  {
    name: "Purchase Return Bills",
    path: "/purchase-return-bill",
    icon: <PiKeyReturnBold size={20} />,
    feature: "purchase_returns",
  },
  {
    name: "Sales Bills",
    path: "/sale-bill",
    icon: <IoCartOutline size={20} />,
  },
  {
    name: "Sales Return",
    path: "/sales-return/list",
    icon: <PiKeyReturnBold size={20} />,
    feature: "sales_returns",
  },
  {
    name: "Advance Payment",
    path: "/advancepayment",
    icon: <PiWallet size={20} />,
    feature: "advance_payments",
  },
  {
    name: "Customers",
    path: "/customers",
    icon: <IoPeopleOutline size={20} />,
    feature: "customers",
  },
  {
    name: "Online Orders",
    path: "/online-orders",
    icon: <IoBagHandleOutline size={20} />,
    feature: "online_store",
  },
];

const superadminMenus = [
  {
    name: "Stores",
    path: "/store",
    icon: <i className="icon-briefcase" />,
  },
];

const posMenuItem = {
  name: "POS",
  path: "/pos",
  icon: <IoDesktopOutline size={20} />,
};

const adminMenus = [
  {
    name: "AI Business Assistant",
    path: "/ai-insights",
    icon: <Sparkles className="w-10 h-10" />,
    feature: "ai_insights",
  },
  {
    name: "Branches",
    path: "/branch",
    icon: <i className="icon-briefcase" />,
    feature: "branch_management",
  },
  {
    name: "Staff",
    path: "/staff",
    icon: <i className="icon-user" />,
    feature: "staff_management",
  },
  {
    name: "Online Settings",
    path: "/online-settings",
    icon: <IoSettingsOutline size={20} />,
    feature: "online_store",
  },
  ...sharedMenuItems,
  posMenuItem,
];

const managerMenus = [
  {
    name: "AI Business Assistant",
    path: "/ai-insights",
    icon: <Sparkles className="w-10 h-10" />,
    feature: "ai_insights",
  },
  {
    name: "Cashiers",
    path: "/staff",
    icon: <i className="icon-user" />,
    feature: "staff_management",
  },
  ...sharedMenuItems,
  posMenuItem,
];

export const getMenuList = (role) => {
  let list = [];

  if (role === "superadmin") list = superadminMenus;
  else if (role === "admin") list = adminMenus;
  else if (role === "manager") list = managerMenus;

  return list.filter((item) => !item.feature || hasFeature(item.feature));
};

export const getVisibleReportLinks = () =>
  reportLinks.filter((item) => !item.feature || hasFeature(item.feature));

// Sidebar categories, in display order. Items appear in the order of `paths`.
// "main" has no heading. A menu page not listed here shows under "Other".
const menuSections = [
  { key: "main", title: null, paths: ["/ai-insights"] },
  {
    key: "sales",
    title: "Sales",
    paths: [
      "/pos",
      "/sale-bill",
      "/sales-return/list",
      "/online-orders",
      "/advancepayment",
      "/customers",
    ],
  },
  {
    key: "purchase",
    title: "Purchase",
    paths: ["/purchase-bill", "/purchase-return-bill", "/suppliers"],
  },
  {
    key: "inventory",
    title: "Inventory",
    paths: [
      "/product",
      "/category",
      "/brand",
      "/product-bulk-details",
      "/print-barcode",
      "/expired-products",
    ],
  },
  {
    key: "accounts",
    title: "Accounts & Reports",
    paths: ["/expenses", "/gst-rates"],
  },
  { key: "other", title: "Other", paths: [] },
  {
    key: "admin",
    title: "Administration",
    paths: ["/store", "/branch", "/staff", "/online-settings"],
  },
];

export const getMenuSections = (role) => {
  const list = getMenuList(role);
  const listed = new Set(menuSections.flatMap((section) => section.paths));

  return menuSections.map(({ key, title, paths }) => ({
    key,
    title,
    items:
      key === "other"
        ? list.filter((item) => !listed.has(item.path))
        : paths
            .map((path) => list.find((item) => item.path === path))
            .filter(Boolean),
  }));
};
