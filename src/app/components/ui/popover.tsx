"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";

import { cn } from "./utils";

const PopoverRoot = PopoverPrimitive.Root as unknown as React.ElementType;
const PopoverTriggerRoot = PopoverPrimitive.Trigger as unknown as React.ElementType;
const PopoverPortalRoot = PopoverPrimitive.Portal as unknown as React.ElementType;
const PopoverContentRoot = PopoverPrimitive.Content as unknown as React.ElementType;
const PopoverAnchorRoot = PopoverPrimitive.Anchor as unknown as React.ElementType;

function Popover(props: any) {
  return <PopoverRoot data-slot="popover" {...props} />;
}

function PopoverTrigger(props: any) {
  return <PopoverTriggerRoot data-slot="popover-trigger" {...props} />;
}

function PopoverContent({ className, align = "center", sideOffset = 4, children, ...props }: any) {
  return (
    <PopoverPortalRoot>
      <PopoverContentRoot
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-md border p-4 shadow-md outline-hidden",
          className,
        )}
        {...props}
      >
        {children}
      </PopoverContentRoot>
    </PopoverPortalRoot>
  );
}

function PopoverAnchor(props: any) {
  return <PopoverAnchorRoot data-slot="popover-anchor" {...props} />;
}

export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor };
