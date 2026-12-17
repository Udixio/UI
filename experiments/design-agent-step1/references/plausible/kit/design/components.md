# Components

Generic components of the Tamis site. Udixio ones come from `@udixio/ui-react`; team-built ones are written by the builder from the contract in their file, with Tailwind classes and the theme tokens only. The mobile menu is a native `<details>` (see SiteHeader), not a Udixio Menu.
Read the file of a component before using it, and use only what exists here: a page needing something else asks for a new generic component first.

## Udixio components
- [Button](components/button.md): the trial (filled), the demo (tonal), plan choices (tonal), low-emphasis links (text).
- [IconButton](components/icon-button.md): the theme toggle and the copy action; never a main action.
- [Card](components/card.md): one subject on an outlined surface: a plan, a benefit, a testimonial.
- [Slider](components/slider.md): the monthly visit volume on the pricing page.
- [Switch](components/switch.md): monthly or annual billing.
- [TextField](components/text-field.md): the quote request and contact forms.
- [Tabs](components/tabs.md): alternative views of one subject, such as one installation snippet per platform.
- [Chip](components/chip.md): filters on lists of testimonials or posts.
- [Badge](components/badge.md): a notification dot on an icon; normally not used on this site.
- [Divider](components/divider.md): a hairline inside a list or a container, used sparingly.
- [Tooltip](components/tooltip.md): a non-essential definition on hover, focus or click.

## Team-built components
- [Section](components/section.md): the vertical unit of every page.
- [SiteHeader](components/site-header.md): brand, main links, the trial, the theme toggle.
- [SiteFooter](components/site-footer.md): who Tamis is, legal links, language, code.
- [StatFigure](components/stat-figure.md): one verifiable figure with its unit and label.
- [ComparisonTable](components/comparison-table.md): a real table of plans or of Tamis against another tool.
- [CodeSnippet](components/code-snippet.md): real, copyable code such as the install script.
- [FeatureCallouts](components/feature-callouts.md): the dashboard capture explained by numbered points.
- [Faq](components/faq.md): questions and answers as native disclosures.
- [Testimonial](components/testimonial.md): a quote from a named, consenting customer.
- [ScreenshotFrame](components/screenshot-frame.md): a real dashboard capture in light and dark.
- [Tag](components/tag.md): a short static label such as the yearly discount "−20 %".
