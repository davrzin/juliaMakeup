"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      duration={4200}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "border-[#E8D5C4] bg-white text-[#2D1A1A] shadow-xl transition-all duration-500",
          title: "text-[#2D1A1A] font-semibold",
          description: "text-[#5C3A3A]/70",
          actionButton: "bg-[#9B4D6B] text-white",
          cancelButton: "bg-[#F9F1F5] text-[#5C3A3A]",
          closeButton: "bg-white border-[#E8D5C4] text-[#5C3A3A]",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
