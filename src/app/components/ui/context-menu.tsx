"use client";

import * as React from "react";
import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";
import { CheckIcon, ChevronRightIcon, CircleIcon } from "lucide-react";

import { cn } from "./utils";

const ContextMenuRoot = ContextMenuPrimitive.Root as unknown as React.ElementType;
const ContextMenuTriggerRoot = ContextMenuPrimitive.Trigger as unknown as React.ElementType;
const ContextMenuGroupRoot = ContextMenuPrimitive.Group as unknown as React.ElementType;
const ContextMenuPortalRoot = ContextMenuPrimitive.Portal as unknown as React.ElementType;
const ContextMenuSubRoot = ContextMenuPrimitive.Sub as unknown as React.ElementType;
const ContextMenuRadioGroupRoot = ContextMenuPrimitive.RadioGroup as unknown as React.ElementType;
const ContextMenuSubTriggerRoot = ContextMenuPrimitive.SubTrigger as unknown as React.ElementType;
const ContextMenuSubContentRoot = ContextMenuPrimitive.SubContent as unknown as React.ElementType;
const ContextMenuContentRoot = ContextMenuPrimitive.Content as unknown as React.ElementType;
const ContextMenuItemRoot = ContextMenuPrimitive.Item as unknown as React.ElementType;
const ContextMenuCheckboxItemRoot = ContextMenuPrimitive.CheckboxItem as unknown as React.ElementType;
const ContextMenuRadioItemRoot = ContextMenuPrimitive.RadioItem as unknown as React.ElementType;
const ContextMenuLabelRoot = ContextMenuPrimitive.Label as unknown as React.ElementType;
const ContextMenuSeparatorRoot = ContextMenuPrimitive.Separator as unknown as React.ElementType;
const ContextMenuItemIndicatorRoot = ContextMenuPrimitive.ItemIndicator as unknown as React.ElementType;

function ContextMenu(props: any) {
  return <ContextMenuRoot data-slot="context-menu" {...props} />;
}

function ContextMenuTrigger(props: any) {
  return <ContextMenuTriggerRoot data-slot="context-menu-trigger" {...props} />;
}

function ContextMenuGroup(props: any) {
  return <ContextMenuGroupRoot data-slot="context-menu-group" {...props} />;
}

function ContextMenuPortal(props: any) {
  return <ContextMenuPortalRoot data-slot="context-menu-portal" {...props} />;
}

function ContextMenuSub(props: any) {
  return <ContextMenuSubRoot data-slot="context-menu-sub" {...props} />;
}

function ContextMenuRadioGroup(props: any) {
  return <ContextMenuRadioGroupRoot data-slot="context-menu-radio-group" {...props} />;
}

function ContextMenuSubTrigger({ className, inset, children, ...props }: any) {
  return (
    <ContextMenuSubTriggerRoot
      data-slot="context-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        "focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto" />
    </ContextMenuSubTriggerRoot>
  );
}

function ContextMenuSubContent({ className, ...props }: any) {
  return (
    <ContextMenuSubContentRoot
      data-slot="context-menu-sub-content"
      className={cn(
        "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-[8rem] origin-(--radix-context-menu-content-transform-origin) overflow-hidden rounded-md border p-1 shadow-lg",
        className,
      )}
      {...props}
    />
  );
}

function ContextMenuContent({ className, ...props }: any) {
  return (
    <ContextMenuPortalRoot>
      <ContextMenuContentRoot
        data-slot="context-menu-content"
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--radix-context-menu-content-available-height) min-w-[8rem] origin-(--radix-context-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border p-1 shadow-md",
          className,
        )}
        {...props}
      />
    </ContextMenuPortalRoot>
  );
}

function ContextMenuItem({ className, inset, variant = "default", ...props }: any) {
  return (
    <ContextMenuItemRoot
      data-slot="context-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        "focus:bg-accent focus:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 dark:data-[variant=destructive]:focus:bg-destructive/20 data-[variant=destructive]:focus:text-destructive data-[variant=destructive]:*:[svg]:!text-destructive [&_svg:not([class*='text-'])]:text-muted-foreground relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function ContextMenuCheckboxItem({ className, children, checked, ...props }: any) {
  return (
    <ContextMenuCheckboxItemRoot
      data-slot="context-menu-checkbox-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      checked={checked}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <ContextMenuItemIndicatorRoot>
          <CheckIcon className="size-4" />
        </ContextMenuItemIndicatorRoot>
      </span>
      {children}
    </ContextMenuCheckboxItemRoot>
  );
}

function ContextMenuRadioItem({ className, children, ...props }: any) {
  return (
    <ContextMenuRadioItemRoot
      data-slot="context-menu-radio-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <ContextMenuItemIndicatorRoot>
          <CircleIcon className="size-2 fill-current" />
        </ContextMenuItemIndicatorRoot>
      </span>
      {children}
    </ContextMenuRadioItemRoot>
  );
}

function ContextMenuLabel({ className, inset, ...props }: any) {
  return (
    <ContextMenuLabelRoot
      data-slot="context-menu-label"
      data-inset={inset}
      className={cn(
        "text-foreground px-2 py-1.5 text-sm font-medium data-[inset]:pl-8",
        className,
      )}
      {...props}
    />
  );
}

function ContextMenuSeparator({ className, ...props }: any) {
  return (
    <ContextMenuSeparatorRoot
      data-slot="context-menu-separator"
      className={cn("bg-border -mx-1 my-1 h-px", className)}
      {...props}
    />
  );
}

function ContextMenuShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="context-menu-shortcut"
      className={cn(
        "text-muted-foreground ml-auto text-xs tracking-widest",
        className,
      )}
      {...props}
    />
  );
}

export {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuCheckboxItem,
  ContextMenuRadioItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuGroup,
  ContextMenuPortal,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuRadioGroup,
};
