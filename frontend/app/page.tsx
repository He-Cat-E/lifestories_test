"use client"

import React, { use, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const APP = () => {
  const router = useRouter();
  const isLoggedIn = false; // replace with real auth check

  useEffect(() => {
    if (!isLoggedIn) {
      router.push(`/login`);
    }
  }, [isLoggedIn]);

  return <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-14">
    <div className="text-center pb-14 text-7xl md:text-8xl text-titleColor font-recoleta">
      LifeStories
    </div>
    <div className="flex items-center justify-center mt-8">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-titleColor"></div>
    </div>
  </div>;
};

export default APP;