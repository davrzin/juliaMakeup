"use client";

import * as React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { CheckIcon, ChevronRightIcon, CircleIcon } from "lucide-react";

import { cn } from "./utils";

const DropdownMenuRoot = DropdownMenuPrimitive.Root as unknown as React.ElementType;
const DropdownMenuPortalRoot = DropdownMenuPrimitive.Portal as unknown as React.ElementType;
const DropdownMenuTriggerRoot = DropdownMenuPrimitive.Trigger as unknown as React.ElementType;
const DropdownMenuContentRoot = DropdownMenuPrimitive.Content as unknown as React.ElementType;
const DropdownMenuGroupRoot = DropdownMenuPrimitive.Group as unknown as React.ElementType;
const DropdownMenuItemRoot = DropdownMenuPrimitive.Item as unknown as React.ElementType;
const DropdownMenuCheckboxItemRoot = DropdownMenuPrimitive.CheckboxItem as unknown as React.ElementType;
const DropdownMenuRadioGroupRoot = DropdownMenuPrimitive.RadioGroup as unknown as React.ElementType;
const DropdownMenuRadioItemRoot = DropdownMenuPrimitive.RadioItem as unknown as React.ElementType;
const DropdownMenuLabelRoot = DropdownMenuPrimitive.Label as unknown as React.ElementType;
const DropdownMenuSeparatorRoot = DropdownMenuPrimitive.Separator as unknown as React.ElementType;
const DropdownMenuSubRoot = DropdownMenuPrimitive.Sub as unknown as React.ElementType;
const DropdownMenuSubTriggerRoot = DropdownMenuPrimitive.SubTrigger as unknown as React.ElementType;
const DropdownMenuSubContentRoot = DropdownMenuPrimitive.SubContent as unknown as React.ElementType;
const DropdownMenuItemIndicatorRoot = DropdownMenuPrimitive.ItemIndicator as unknown as React.ElementType;

function DropdownMenu(props: any) {
  return <DropdownMenuRoot data-slot="dropdown-menu" {...props} />;
}

function DropdownMenuPortal(props: any) {
  return <DropdownMenuPortalRoot data-slot="dropdown-menu-portal" {...props} />;
}

function DropdownMenuTrigger(props: any) {
  return <DropdownMenuTriggerRoot data-slot="dropdown-menu-trigger" {...props} />;
}

function DropdownMenuContent({ className, sideOffset = 4, ...props }: any) {
  return (
    <DropdownMenuPortalRoot>
      <DropdownMenuContentRoot
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border p-1 shadow-md",
          className,
        )}
        {...props}
      />
    </DropdownMenuPortalRoot>
  );
}

function DropdownMenuGroup(props: any) {
  return <DropdownMenuGroupRoot data-slot="dropdown-menu-group" {...props} />;
}

function DropdownMenuItem({ className, inset, variant = "default", ...props }: any) {
  return (
    <DropdownMenuItemRoot
      data-slot="dropdown-menu-item"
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

function DropdownMenuCheckboxItem({ className, children, checked, ...props }: any) {
  return (
    <DropdownMenuCheckboxItemRoot
      data-slot="dropdown-menu-checkbox-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      checked={checked}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <DropdownMenuItemIndicatorRoot>
          <CheckIcon className="size-4" />
        </DropdownMenuItemIndicatorRoot>
      </span>
      {children}
    </DropdownMenuCheckboxItemRoot>
  );
}

function DropdownMenuRadioGroup(props: any) {
  return <DropdownMenuRadioGroupRoot data-slot="dropdown-menu-radio-group" {...props} />;
}

function DropdownMenuRadioItem({ className, children, ...props }: any) {
  return (
    <DropdownMenuRadioItemRoot
      data-slot="dropdown-menu-radio-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <DropdownMenuItemIndicatorRoot>
          <CircleIcon className="size-2 fill-current" />
        </DropdownMenuItemIndicatorRoot>
      </span>
      {children}
    </DropdownMenuRadioItemRoot>
  );
}

function DropdownMenuLabel({ className, inset, ...props }: any) {
  return (
    <DropdownMenuLabelRoot
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn("px-2 py-1.5 text-sm font-medium data-[inset]:pl-8", className)}
      {...props}
    />
  );
}

function DropdownMenuSeparator({ className, ...props }: any) {
  return (
    <DropdownMenuSeparatorRoot
      data-slot="dropdown-menu-separator"
      className={cn("bg-border -mx-1 my-1 h-px", className)}
      {...props}
    />
  );
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn("text-muted-foreground ml-auto text-xs tracking-widest", className)}
      {...props}
    />
  );
}

function DropdownMenuSub(props: any) {
  return <DropdownMenuSubRoot data-slot="dropdown-menu-sub" {...props} />;
}

function DropdownMenuSubTrigger({ className, inset, children, ...props }: any) {
  return (
    <DropdownMenuSubTriggerRoot
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        "focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[inset]:pl-8",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto size-4" />
    </DropdownMenuSubTriggerRoot>
  );
}

function DropdownMenuSubContent({ className, ...props }: any) {
  return (
    <DropdownMenuSubContentRoot
      data-slot="dropdown-menu-sub-content"
      className={cn(
        "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-hidden rounded-md border p-1 shadow-lg",
+        className,
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
};
