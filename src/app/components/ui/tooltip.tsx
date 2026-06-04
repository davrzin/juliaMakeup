"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

import { cn } from "./utils";

const TooltipProviderRoot = TooltipPrimitive.Provider as unknown as React.ElementType;
const TooltipRoot = TooltipPrimitive.Root as unknown as React.ElementType;
const TooltipTriggerRoot = TooltipPrimitive.Trigger as unknown as React.ElementType;
const TooltipPortalRoot = TooltipPrimitive.Portal as unknown as React.ElementType;
const TooltipContentRoot = TooltipPrimitive.Content as unknown as React.ElementType;
const TooltipArrowRoot = TooltipPrimitive.Arrow as unknown as React.ElementType;

function TooltipProvider({ delayDuration = 0, ...props }: any) {
  return <TooltipProviderRoot data-slot="tooltip-provider" delayDuration={delayDuration} {...props} />;
}

function Tooltip(props: any) {
  return (
    <TooltipProvider>
      <TooltipRoot data-slot="tooltip" {...props} />
    </TooltipProvider>
  );
}

function TooltipTrigger(props: any) {
  return <TooltipTriggerRoot data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ...props
}: any) {
  return (
    <TooltipPortalRoot>
      <TooltipContentRoot
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          "bg-primary text-primary-foreground animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-fit origin-(--radix-tooltip-content-transform-origin) rounded-md px-3 py-1.5 text-xs text-balance",
          className,
        )}
        {...props}
      >
        {children}
        <TooltipArrowRoot className="bg-primary fill-primary z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px]" />
      </TooltipContentRoot>
    </TooltipPortalRoot>
  );
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
