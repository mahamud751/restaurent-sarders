"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PageContainer } from "@/components/admin/admin-shell";
import { PageHeader, Tabs } from "@/components/ui";
import { useCategories, useMenuItems } from "@/lib/queries";
import { useAuth } from "@/store/auth";
import { isMgmt } from "@/lib/roles";
import { MenuItemsManager } from "./_components/menu-items-manager";
import { CategoriesManager } from "./_components/categories-manager";

type Tab = "items" | "categories";

export default function MenuPage() {
  const [tab, setTab] = useState<Tab>("items");
  const user = useAuth((s) => s.user);
  const mgmt = isMgmt(user?.role);
  const { data: categories } = useCategories(true);
  const { data: items } = useMenuItems();

  return (
    <PageContainer>
      <PageHeader
        title="Menu"
        description={mgmt ? "Manage dishes, prices, add-ons and categories." : "Browse the menu and toggle dish availability."}
        actions={
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            items={[
              { value: "items", label: "Menu items", count: items?.length },
              { value: "categories", label: "Categories", count: categories?.length },
            ]}
          />
        }
      />
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {tab === "items" ? <MenuItemsManager canManage={mgmt} /> : <CategoriesManager canManage={mgmt} />}
        </motion.div>
      </AnimatePresence>
    </PageContainer>
  );
}
