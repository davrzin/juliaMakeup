"use client";

import * as React from "react";
import * as HoverCardPrimitive from "@radix-ui/react-hover-card";

import { cn } from "./utils";

const HoverCardRoot = HoverCardPrimitive.Root as unknown as React.ElementType;
const HoverCardTriggerRoot = HoverCardPrimitive.Trigger as unknown as React.ElementType;
const HoverCardPortalRoot = HoverCardPrimitive.Portal as unknown as React.ElementType;
const HoverCardContentRoot = HoverCardPrimitive.Content as unknown as React.ElementType;

function HoverCard(props: any) {
  return <HoverCardRoot data-slot="hover-card" {...props} />;
}

function HoverCardTrigger(props: any) {
  return <HoverCardTriggerRoot data-slot="hover-card-trigger" {...props} />;
}

function HoverCardContent({ className, align = "center", sideOffset = 4, ...props }: any) {
  return (
    <HoverCardPortalRoot data-slot="hover-card-portal">
      <HoverCardContentRoot
        data-slot="hover-card-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-64 origin-(--radix-hover-card-content-transform-origin) rounded-md border p-4 shadow-md outline-hidden",
          className,
        )}
        {...props}
      />
    </HoverCardPortalRoot>
  );
}

export { HoverCard, HoverCardTrigger, HoverCardContent };
