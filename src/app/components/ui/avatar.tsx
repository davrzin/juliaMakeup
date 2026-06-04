"use client";

import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";

import { cn } from "./utils";

const AvatarRoot = AvatarPrimitive.Root as unknown as React.ElementType;
const AvatarImageRoot = AvatarPrimitive.Image as unknown as React.ElementType;
const AvatarFallbackRoot = AvatarPrimitive.Fallback as unknown as React.ElementType;

function Avatar({ className, ...props }: any) {
  return <AvatarRoot data-slot="avatar" className={cn("relative flex size-10 shrink-0 overflow-hidden rounded-full", className)} {...props} />;
}

function AvatarImage({ className, ...props }: any) {
  return <AvatarImageRoot data-slot="avatar-image" className={cn("aspect-square size-full", className)} {...props} />;
}

function AvatarFallback({ className, ...props }: any) {
  return <AvatarFallbackRoot data-slot="avatar-fallback" className={cn("bg-muted flex size-full items-center justify-center rounded-full", className)} {...props} />;
}

export { Avatar, AvatarImage, AvatarFallback };
