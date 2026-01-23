// Type definitions for ical.js
// Since ical.js doesn't have official TypeScript types, we provide minimal types here

declare module "ical.js" {
  export class Component {
    constructor(name: string);
    constructor(jCal: any[]);
    
    name: string;
    
    getFirstPropertyValue(name: string): any;
    getFirstProperty(name: string): Property | null;
    updatePropertyWithValue(name: string, value: any): void;
    removeAllProperties(name: string): void;
    addPropertyWithValue(name: string, value: any): void;
    addSubcomponent(component: Component): void;
    getFirstSubcomponent(name: string): Component | null;
    clone(): Component;
    toString(): string;
  }

  export class Property {
    name: string;
    
    getFirstValue(): any;
    setParameter(name: string, value: string): void;
  }

  export interface ICALNamespace {
    Component: typeof Component;
    parse(icalString: string): any[];
  }

  const ICAL: ICALNamespace;
  export default ICAL;
}
