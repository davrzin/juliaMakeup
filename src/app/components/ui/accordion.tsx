"use client";

import * as React from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDownIcon } from "lucide-react";

import { cn } from "./utils";

const AccordionRoot = AccordionPrimitive.Root as unknown as React.ElementType;
const AccordionItemRoot = AccordionPrimitive.Item as unknown as React.ElementType;
const AccordionHeaderRoot = AccordionPrimitive.Header as unknown as React.ElementType;
const AccordionTriggerRoot = AccordionPrimitive.Trigger as unknown as React.ElementType;
const AccordionContentRoot = AccordionPrimitive.Content as unknown as React.ElementType;

function Accordion(props: any) {
  return <AccordionRoot data-slot="accordion" {...props} />;
}

function AccordionItem({ className, ...props }: any) {
  return (
    <AccordionItemRoot
      data-slot="accordion-item"
      className={cn("border-b last:border-b-0", className)}
      {...props}
    />
  );
}

function AccordionTrigger({ className, children, ...props }: any) {
  return (
    <AccordionHeaderRoot className="flex">
      <AccordionTriggerRoot
        data-slot="accordion-trigger"
        className={cn(
          "focus-visible:border-ring focus-visible:ring-ring/50 flex flex-1 items-start justify-between gap-4 rounded-md py-4 text-left text-sm font-medium transition-all outline-none hover:underline focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&[data-state=open]>svg]:rotate-180",
          className,
        )}
        {...props}
      >
        {children}
        <ChevronDownIcon className="text-muted-foreground pointer-events-none size-4 shrink-0 translate-y-0.5 transition-transform duration-200" />
      </AccordionTriggerRoot>
    </AccordionHeaderRoot>
  );
}

function AccordionContent({ className, children, ...props }: any) {
  return (
    <AccordionContentRoot
      data-slot="accordion-content"
      className="data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down overflow-hidden text-sm"
      {...props}
    >
      <div className={cn("pt-0 pb-4", className)}>{children}</div>
    </AccordionContentRoot>
  );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
