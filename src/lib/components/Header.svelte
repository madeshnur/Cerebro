<script lang="ts">
	import { ChevronLeft, Home, MoreVertical } from 'lucide-svelte';
	import { Button, buttonVariants } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { goto } from '$app/navigation';
	import type { ComponentType, Snippet } from 'svelte';

	export type HeaderAction = {
		label: string;
		icon?: ComponentType;
		onClick?: () => void;
		href?: string;
		destructive?: boolean;
	};

	let {
		title = '',
		showBack = false,
		showHome = false,
		backUrl,
		homeUrl = '/',
		dropdownActions = [],
		customActions
	}: {
		title?: string;
		showBack?: boolean;
		showHome?: boolean;
		backUrl?: string;
		homeUrl?: string;
		dropdownActions?: HeaderAction[];
		customActions?: Snippet;
	} = $props();

	function handleBack() {
		if (backUrl) goto(backUrl);
		else history.back();
	}
</script>

<header class="sticky top-0 z-40 w-full bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
	<div class="flex h-14 items-center justify-between px-2 md:px-4">
		<!-- Left side: Navigation & Title -->
		<div class="flex items-center gap-1 overflow-hidden">
			{#if showBack}
				<Button variant="ghost" size="icon" class="size-10 shrink-0 rounded-full" onclick={handleBack} aria-label="Go back">
					<span><ChevronLeft class="size-6" /></span>
				</Button>
			{/if}

			{#if showHome}
				<Button variant="ghost" size="icon" class="size-10 shrink-0 rounded-full" href={homeUrl} aria-label="Go home">
					<span><Home class="size-5" /></span>
				</Button>
			{/if}

			{#if title}
				<h1 class="text-xl font-semibold tracking-tight truncate px-1">{title}</h1>
			{/if}
		</div>

		<!-- Right side: Actions -->
		<div class="flex items-center gap-1 shrink-0">
			{#if customActions}
				{@render customActions()}
			{/if}

			{#if dropdownActions && dropdownActions.length > 0}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger class={buttonVariants({ variant: 'ghost', size: 'icon' }) + " size-10 rounded-full shrink-0"} aria-label="More options">
						<MoreVertical class="size-5" />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="w-48">
						{#each dropdownActions as action (action)}
							<DropdownMenu.Item
								onclick={() => {
									if (action.onClick) action.onClick();
									if (action.href) goto(action.href);
								}}
								class={action.destructive ? 'text-destructive focus:text-destructive' : ''}
							>
								{#if action.icon}
									{@const Icon = action.icon}
									<Icon class="mr-2 size-4" />
								{/if}
								{action.label}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			{/if}
		</div>
	</div>
</header>
