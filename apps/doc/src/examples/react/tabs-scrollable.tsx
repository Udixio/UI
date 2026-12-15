import { Tab, TabGroup, TabPanel, TabPanels, Tabs } from '@udixio/ui-react';

const sections = [
  'Overview',
  'Activity',
  'Analytics',
  'Reports',
  'Billing',
  'Members',
];

export default function TabsScrollableReact() {
  return (
    <div className="w-full max-w-md">
      <TabGroup defaultSelectedTab={0}>
        <Tabs scrollable>
          {sections.map((section) => (
            <Tab key={section} label={section} />
          ))}
        </Tabs>
        <TabPanels>
          {sections.map((section) => (
            <TabPanel key={section}>
              <div className="p-4">
                <h3 className="text-title-medium">{section}</h3>
                <p className="text-body-medium text-on-surface-variant">
                  The {section.toLowerCase()} for this account.
                </p>
              </div>
            </TabPanel>
          ))}
        </TabPanels>
      </TabGroup>
    </div>
  );
}
