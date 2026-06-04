"use client";

import * as React from "react";
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";

import { cn } from "./utils";

const ScrollAreaRoot = ScrollAreaPrimitive.Root as unknown as React.ElementType;
const ScrollAreaViewportRoot = ScrollAreaPrimitive.Viewport as unknown as React.ElementType;
const ScrollAreaScrollbarRoot = ScrollAreaPrimitive.ScrollAreaScrollbar as unknown as React.ElementType;
const ScrollAreaThumbRoot = ScrollAreaPrimitive.ScrollAreaThumb as unknown as React.ElementType;
const ScrollAreaCornerRoot = ScrollAreaPrimitive.Corner as unknown as React.ElementType;

function ScrollArea({ className, children, ...props }: any) {
  return (
    <ScrollAreaRoot data-slot="scroll-area" className={cn("relative", className)} {...props}>
      <ScrollAreaViewportRoot data-slot="scroll-area-viewport" className="focus-visible:ring-ring/50 size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:outline-1">
        {children}
      </ScrollAreaViewportRoot>
      <ScrollBar />
      <ScrollAreaCornerRoot />
    </ScrollAreaRoot>
  );
}

function ScrollBar({ className, orientation = "vertical", ...props }: any) {
  return (
    <ScrollAreaScrollbarRoot data-slot="scroll-area-scrollbar" orientation={orientation} className={cn("flex touch-none p-px transition-colors select-none", orientation === "vertical" && "h-full w-2.5 border-l border-l-transparent", orientation === "horizontal" && "h-2.5 flex-col border-t border-t-transparent", className)} {...props}>
      <ScrollAreaThumbRoot data-slot="scroll-area-thumb" className="bg-border relative flex-1 rounded-full" />
    </ScrollAreaScrollbarRoot>
  );
}

export { ScrollArea, ScrollBar };
