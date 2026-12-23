<script lang="ts">
  import { iAdd } from '@udixio/icons-rounded-400/add';
  import { iChat } from '@udixio/icons-rounded-400/chat';
  import { iHome } from '@udixio/icons-rounded-400/home';
  import { iInbox } from '@udixio/icons-rounded-400/inbox';
  import { iNotifications } from '@udixio/icons-rounded-400/notifications';
  import { Fab, NavigationRail, NavigationRailItem } from '@udixio/ui-svelte';

  let selectedItem = $state<number | null>(0);
  // What each destination has waiting. Material recommends clearing a badge
  // once its destination has been viewed, so selecting an item removes it; the
  // badge animates out, and back in when a message arrives.
  let unread = $state({ inbox: 3, chat: true, notifications: 1000 });

  // Viewing a destination clears what it had waiting.
  $effect(() => {
    if (selectedItem === 1) unread.inbox = 0;
    if (selectedItem === 2) unread.chat = false;
    if (selectedItem === 3) unread.notifications = 0;
  });
</script>

<NavigationRail class="bg-surface-container-highest h-[420px]" bind:selectedItem>
  {#snippet fab()}
    <Fab label="New message" icon={iAdd} onclick={() => (unread.inbox += 1)} />
  {/snippet}
  <NavigationRailItem icon={iHome} iconSelected={iHome} label="Home" />
  <NavigationRailItem
    icon={iInbox}
    iconSelected={iInbox}
    label="Inbox"
    badge={unread.inbox
      ? { label: unread.inbox, description: `${unread.inbox} unread messages` }
      : undefined}
  />
  <NavigationRailItem
    icon={iChat}
    iconSelected={iChat}
    label="Chat"
    badge={unread.chat ? { description: 'New activity' } : undefined}
  />
  <NavigationRailItem
    icon={iNotifications}
    iconSelected={iNotifications}
    label="Alerts"
    badge={unread.notifications
      ? { label: unread.notifications, max: 999, description: '999 or more notifications' }
      : undefined}
  />
</NavigationRail>
