"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "./utils";

const ProgressRoot = ProgressPrimitive.Root as unknown as React.ElementType;
const ProgressIndicatorRoot = ProgressPrimitive.Indicator as unknown as React.ElementType;

function Progress({ className, value, ...props }: any) {
  return (
    <ProgressRoot data-slot="progress" className={cn("bg-primary/20 relative h-2 w-full overflow-hidden rounded-full", className)} {...props}>
      <ProgressIndicatorRoot data-slot="progress-indicator" className="bg-primary h-full w-full flex-1 transition-all" style={{ transform: `translateX(-${100 - (value || 0)}%)` }} />
    </ProgressRoot>
  );
}

export { Progress };
