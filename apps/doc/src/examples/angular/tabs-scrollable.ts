import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Tab, TabGroup, TabPanel, TabPanels, Tabs } from '@udixio/ui-angular';

@Component({
  selector: 'docs-tabs-scrollable-angular',
  standalone: true,
  imports: [Tabs, Tab, TabGroup, TabPanels, TabPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full max-w-md">
      <udx-tab-group [defaultSelectedTab]="0">
        <udx-tabs [scrollable]="true">
          <udx-tab label="Overview" />
          <udx-tab label="Activity" />
          <udx-tab label="Analytics" />
          <udx-tab label="Reports" />
          <udx-tab label="Billing" />
          <udx-tab label="Members" />
        </udx-tabs>
        <udx-tab-panels>
          <udx-tab-panel>
            <div class="p-4">
              <h3 class="text-title-medium">Overview</h3>
              <p class="text-body-medium text-on-surface-variant">
                The overview for this account.
              </p>
            </div>
          </udx-tab-panel>
          <udx-tab-panel>
            <div class="p-4">
              <h3 class="text-title-medium">Activity</h3>
              <p class="text-body-medium text-on-surface-variant">
                The activity for this account.
              </p>
            </div>
          </udx-tab-panel>
          <udx-tab-panel>
            <div class="p-4">
              <h3 class="text-title-medium">Analytics</h3>
              <p class="text-body-medium text-on-surface-variant">
                The analytics for this account.
              </p>
            </div>
          </udx-tab-panel>
          <udx-tab-panel>
            <div class="p-4">
              <h3 class="text-title-medium">Reports</h3>
              <p class="text-body-medium text-on-surface-variant">
                The reports for this account.
              </p>
            </div>
          </udx-tab-panel>
          <udx-tab-panel>
            <div class="p-4">
              <h3 class="text-title-medium">Billing</h3>
              <p class="text-body-medium text-on-surface-variant">
                The billing for this account.
              </p>
            </div>
          </udx-tab-panel>
          <udx-tab-panel>
            <div class="p-4">
              <h3 class="text-title-medium">Members</h3>
              <p class="text-body-medium text-on-surface-variant">
                The members for this account.
              </p>
            </div>
          </udx-tab-panel>
        </udx-tab-panels>
      </udx-tab-group>
    </div>
  `,
})
export class TabsScrollableAngular {}
