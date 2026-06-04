"use client";

import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";

const CollapsibleRoot = CollapsiblePrimitive.Root as unknown as React.ElementType;
const CollapsibleTriggerRoot = CollapsiblePrimitive.CollapsibleTrigger as unknown as React.ElementType;
const CollapsibleContentRoot = CollapsiblePrimitive.CollapsibleContent as unknown as React.ElementType;

function Collapsible(props: any) {
  return <CollapsibleRoot data-slot="collapsible" {...props} />;
}

function CollapsibleTrigger(props: any) {
  return <CollapsibleTriggerRoot data-slot="collapsible-trigger" {...props} />;
}

function CollapsibleContent(props: any) {
  return <CollapsibleContentRoot data-slot="collapsible-content" {...props} />;
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
