'use client';

import React, { useState } from 'react';
import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';
import AdminFooter from './AdminFooter';

export default function AdminLayout({ children }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="admin-compact-density min-h-screen flex bg-neutral-50 dark:bg-black text-black dark:text-white selection:bg-black selection:text-white dark:selection:bg-white dark:selection:text-black">
      <AdminSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader onMenuOpen={() => setIsSidebarOpen(true)} />
        <main className="flex-1 p-3 sm:p-4 lg:p-5 2xl:p-6 overflow-y-auto overflow-x-hidden">
          {children}
        </main>
        <AdminFooter />
      </div>
    </div>
  );
}
