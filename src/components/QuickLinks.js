import React from "react";
import { Link } from "react-router-dom";
import {
  BanknoteArrowDown,
  Monitor,
  PackagePlus,
  PackageX,
  ReceiptText,
  ShoppingBag,
  ShoppingCart,
  Undo2,
} from "lucide-react";
import { hasFeature } from "../utils/hasFeature";

// Dashboard shortcuts for everyday work. `to` opens the page, `all` is the
// "View all" list under it. `feature` must match the route's feature in App.js.
const GROUPS = [
  {
    title: "Sales",
    hint: "Billing and customer orders",
    links: [
      { name: "POS Screen", to: "/pos", all: "/sale-bill", icon: Monitor },
      {
        name: "Sales Bills",
        to: "/sale-bill",
        all: "/sale-bill",
        icon: ReceiptText,
      },
      {
        name: "Sales Return",
        to: "/sales-bill/return",
        all: "/sales-return/list",
        icon: Undo2,
        feature: "sales_returns",
      },
      {
        name: "Online Orders",
        to: "/online-orders",
        all: "/online-orders",
        icon: ShoppingBag,
        feature: "online_store",
      },
    ],
  },
  {
    title: "Purchase & Stock",
    hint: "Stock coming in and expenses",
    links: [
      {
        name: "New Purchase",
        to: "/create-purchase-bill",
        all: "/purchase-bill",
        icon: ShoppingCart,
        feature: "purchase_bills",
      },
      {
        name: "Purchase Return",
        to: "/create-purchase-return-bill",
        all: "/purchase-return-bill",
        icon: PackageX,
        feature: "purchase_returns",
      },
      {
        name: "Add Product",
        to: "/create-product",
        all: "/product",
        icon: PackagePlus,
        feature: "products",
      },
      {
        name: "Expenses",
        to: "/expenses",
        all: "/expenses",
        icon: BanknoteArrowDown,
      },
    ],
  },
];

const css = `
  .quick-links { margin-bottom: 28px; }
  .quick-links-title { margin: 0; font-size: 18px; line-height: 26px; font-weight: 700; color: #111827; }
  .quick-links-sub { margin: 0 0 12px; font-size: 13px; line-height: 20px; color: #64748b; }
  .quick-links-groups { display: flex; flex-wrap: wrap; gap: 16px; }
  .quick-links-group {
    flex: 1 1 400px;
    min-width: 0;
    padding: 16px;
    box-sizing: border-box;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
  }
  .quick-links-group-head { margin-bottom: 12px; font-size: 13px; line-height: 20px; color: #64748b; }
  .quick-links-group-head strong { margin-right: 8px; font-size: 15px; font-weight: 600; color: #111827; }
  .quick-links-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 10px; }
  .quick-links-item { text-align: center; }
  .quick-links-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 14px 6px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background: #fff;
    color: #111827;
    font-size: 14px;
    line-height: 20px;
    font-weight: 500;
    text-decoration: none;
    transition: border-color 0.2s ease, background 0.2s ease;
  }
  .quick-links-tile:hover, .quick-links-tile:focus-visible {
    border-color: #2878f0;
    background: #f7faff;
    color: #2563eb;
    text-decoration: none;
  }
  .quick-links-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: #eaf2ff;
    color: #2563eb;
  }
  .quick-links-all { display: inline-block; padding: 6px 8px 0; font-size: 12px; line-height: 18px; color: #64748b; }
  .quick-links-all:hover { color: #2563eb; }
`;

const QuickLinks = () => {
  const groups = GROUPS.map((group) => ({
    ...group,
    links: group.links.filter((l) => !l.feature || hasFeature(l.feature)),
  })).filter((group) => group.links.length > 0);

  return (
    <section className="quick-links" aria-label="Quick links">
      <style>{css}</style>
      <h3 className="quick-links-title">Quick Links</h3>
      <p className="quick-links-sub">Click an icon to open it directly.</p>

      <div className="quick-links-groups">
        {groups.map(({ title, hint, links }) => (
          <div key={title} className="quick-links-group">
            <div className="quick-links-group-head">
              <strong>{title}</strong>
              {hint}
            </div>
            <div className="quick-links-grid">
              {links.map(({ name, to, all, icon: Icon }) => (
                <div key={to} className="quick-links-item">
                  <Link to={to} className="quick-links-tile">
                    <span className="quick-links-icon">
                      <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    {name}
                  </Link>
                  <Link
                    to={all}
                    className="quick-links-all"
                    aria-label={`View all: ${name}`}
                  >
                    View all
                  </Link>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default QuickLinks;
