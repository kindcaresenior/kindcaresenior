---
name: KindCare Senior
colors:
  surface: '#f9f9f8'
  surface-dim: '#dadad9'
  surface-bright: '#f9f9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f4f3'
  surface-container: '#eeeeed'
  surface-container-high: '#e8e8e7'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#3d4947'
  inverse-surface: '#2f3130'
  inverse-on-surface: '#f1f1f0'
  outline: '#6d7a77'
  outline-variant: '#bcc9c6'
  surface-tint: '#006a61'
  primary: '#00685f'
  on-primary: '#ffffff'
  primary-container: '#008378'
  on-primary-container: '#f4fffc'
  inverse-primary: '#6bd8cb'
  secondary: '#b90538'
  on-secondary: '#ffffff'
  secondary-container: '#dc2c4f'
  on-secondary-container: '#fffbff'
  tertiary: '#825100'
  on-tertiary: '#ffffff'
  tertiary-container: '#a36700'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#89f5e7'
  primary-fixed-dim: '#6bd8cb'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#005049'
  secondary-fixed: '#ffdadb'
  secondary-fixed-dim: '#ffb2b7'
  on-secondary-fixed: '#40000d'
  on-secondary-fixed-variant: '#92002a'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#f9f9f8'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
typography:
  display-lg:
    fontFamily: Nunito Sans
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Nunito Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-md:
    fontFamily: Nunito Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Nunito Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Nunito Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Nunito Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Nunito Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  headline-lg-mobile:
    fontFamily: Nunito Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 40px
---

## Brand & Style

The design system is built on a foundation of empathy, clarity, and reliability. It avoids the cold, sterile aesthetic often associated with medical software, opting instead for a **Human-Centric Modern** style. This approach prioritizes the well-being of both the caregiver and the resident by using soft textures, warm tones, and high-legibility layouts.

The visual language balances professional management needs with a welcoming, residential feel. It utilizes generous whitespace to reduce cognitive load in high-stress healthcare environments. Surfaces are layered subtly to provide clear information architecture without overwhelming the user with complex shadows or aggressive borders.

## Colors

The palette is anchored by **Teal**, a color that evokes health, tranquility, and competence. This is supported by a **Warm White** background to maintain a "home-like" feel rather than a clinical one.

- **Primary (Teal):** Used for primary branding, active states, and core navigation elements.
- **Secondary (Coral):** Reserved for important soft actions or highlights that need to stand out from the teal.
- **Tertiary (Amber):** Used for preventative alerts or non-critical attention items.
- **Surface:** Use `#FAFAF9` for the main background. Use absolute white `#FFFFFF` for cards and content containers to create a soft, distinguishable lift.
- **Accessibility:** All text-on-background combinations must maintain a minimum 4.5:1 contrast ratio to ensure readability for staff across various lighting conditions and device qualities.

## Typography

The design system uses **Nunito Sans** for its humanist characteristics and rounded terminals, which contribute to a friendly and approachable interface. 

- **Readability:** The minimum body size is strictly 14px, though 16px is preferred for most administrative tasks to prevent eye strain during long shifts.
- **Hierarchy:** Use font weight (600 and 700) to distinguish headings clearly.
- **Spacing:** Increased line heights (minimum 1.5x for body text) ensure that text is accessible to users who may be multi-tasking or viewing tablets from a distance.

## Layout & Spacing

The layout philosophy follows a **Fluid Grid** model with a focus on generous internal padding to ensure touch-targets are easily accessible on tablets.

- **Grid:** A 12-column system for desktop, collapsing to 8 columns for tablets and 4 for mobile.
- **Density:** This design system mandates a "Low Density" approach. Elements should never feel cramped. Data-heavy tables should utilize 16px vertical padding for rows to ensure legibility.
- **Safe Areas:** Maintain a minimum 40px margin on desktop to let the content "breathe," centering the focus on the resident's data or management tasks.

## Elevation & Depth

To maintain a calm and organized environment, the design system uses **Tonal Layering** and **Ambient Shadows** instead of harsh lines.

- **Surface Tiers:** The base layer is the Warm White background. White cards (#FFFFFF) sit on top of this background to represent individual modules or resident profiles.
- **Shadows:** Use extremely soft, diffused shadows with a slight Teal tint (e.g., `rgba(13, 148, 136, 0.08)`) to give cards a gentle lift. Avoid high-contrast black shadows.
- **Interaction:** Hover states should slightly increase the shadow spread rather than changing the color drastically, mimicking a physical lift.

## Shapes

The shape language is defined by **Rounded** corners to reinforce the welcoming and safe brand personality.

- **Cards & Containers:** Use 12px (`rounded-lg`) as the standard for all content containers and cards.
- **Buttons:** Use 8px (`rounded-md`) for buttons to make them feel sturdy but friendly.
- **Inputs:** Use 8px to match buttons, creating a cohesive form-entry experience.
- **Icon Enclosures:** Smaller elements like tags or icons should use 4px or full-pill shapes depending on their function.

## Components

### Buttons
- **Primary:** Solid Teal with white text. High contrast, 48px minimum height for touch accessibility.
- **Secondary:** Outlined Teal with a 2px stroke. Used for secondary actions like "Cancel" or "Print."
- **Tertiary:** Solid Coral, used sparingly for "Critical" actions like emergency alerts or medication errors.

### Input Fields
- Use a soft gray border (2px) that turns Teal on focus. 
- Labels must always be visible (above the field), never just as placeholder text.
- Include large, clear error messages in Semantic Red below the field.

### Cards (Resident Profiles/Tasks)
- White background, 12px corner radius, and an 8px Teal top-border to indicate "Active" status. 
- Content should be grouped with `lg` (24px) spacing between sections.

### Chips & Status Indicators
- Use pill-shaped backgrounds with low-opacity versions of the semantic colors (e.g., light green background with dark green text for "Stable").

### Lists
- Use "divided" lists with soft horizontal rules. Each list item should have a minimum height of 64px to accommodate easy tapping on tablet devices.

### Icons
- Use 2px stroke weight outline icons. The icons should be sourced from a library that feels friendly and non-clinical. Icons should always be accompanied by text labels where possible to aid navigation.