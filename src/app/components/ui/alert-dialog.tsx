"use client";

import * as React from "react";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";

import { cn } from "./utils";
import { buttonVariants } from "./button";

const AlertDialogRoot = AlertDialogPrimitive.Root as unknown as React.ElementType;
const AlertDialogTriggerRoot = AlertDialogPrimitive.Trigger as unknown as React.ElementType;
const AlertDialogPortalRoot = AlertDialogPrimitive.Portal as unknown as React.ElementType;
const AlertDialogOverlayRoot = AlertDialogPrimitive.Overlay as unknown as React.ElementType;
const AlertDialogContentRoot = AlertDialogPrimitive.Content as unknown as React.ElementType;
const AlertDialogTitleRoot = AlertDialogPrimitive.Title as unknown as React.ElementType;
const AlertDialogDescriptionRoot = AlertDialogPrimitive.Description as unknown as React.ElementType;
const AlertDialogActionRoot = AlertDialogPrimitive.Action as unknown as React.ElementType;
const AlertDialogCancelRoot = AlertDialogPrimitive.Cancel as unknown as React.ElementType;

function AlertDialog(props: any) {
  return <AlertDialogRoot data-slot="alert-dialog" {...props} />;
}

function AlertDialogTrigger(props: any) {
  return <AlertDialogTriggerRoot data-slot="alert-dialog-trigger" {...props} />;
}

function AlertDialogPortal(props: any) {
  return <AlertDialogPortalRoot data-slot="alert-dialog-portal" {...props} />;
}

function AlertDialogOverlay({ className, ...props }: any) {
  return (
    <AlertDialogOverlayRoot
      data-slot="alert-dialog-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogContent({ className, ...props }: any) {
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogContentRoot
        data-slot="alert-dialog-content"
        className={cn(
          "bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-90 data-[state=open]:zoom-in-90 fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border p-6 shadow-lg duration-500 ease-out sm:max-w-lg",
          className,
        )}
        {...props}
      />
    </AlertDialogPortal>
  );
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  );
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogTitle({ className, ...props }: any) {
  return (
    <AlertDialogTitleRoot
      data-slot="alert-dialog-title"
      className={cn("text-lg font-semibold", className)}
      {...props}
    />
  );
}

function AlertDialogDescription({ className, ...props }: any) {
  return (
    <AlertDialogDescriptionRoot
      data-slot="alert-dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  );
}

function AlertDialogAction({ className, ...props }: any) {
  return (
    <AlertDialogActionRoot
      className={cn(buttonVariants(), className)}
      {...props}
    />
  );
}

function AlertDialogCancel({ className, ...props }: any) {
  return (
    <AlertDialogCancelRoot
      className={cn(buttonVariants({ variant: "outline" }), className)}
      {...props}
    />
  );
}

export {
  AlertDialog,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
};
