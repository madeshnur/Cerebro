<script lang="ts">
  import { locationsStore } from "../locations.store.svelte";
  import {
    formatCoordinates,
    isGeolocationSupported
  } from "../location.service";
  import type { SavedLocation } from "../models/SavedLocation";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Badge } from "$lib/components/ui/badge";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle
  } from "$lib/components/ui/card";
  import {
    MapPin,
    Crosshair,
    Loader2,
    Star,
    Trash2,
    Navigation,
    AlertCircle
  } from "lucide-svelte";

  let locationName = $state("");
  let setAsCurrent = $state(true);
  let editingId = $state<string | null>(null);
  let editName = $state("");

  const geoSupported = isGeolocationSupported();

  async function handleCapture() {
    if (!locationName.trim()) return;
    try {
      await locationsStore.captureAndSave(locationName, setAsCurrent);
      locationName = "";
    } catch {
      /* error shown via store */
    }
  }

  function startRename(location: SavedLocation) {
    editingId = location.id;
    editName = location.name;
  }

  async function saveRename() {
    if (!editingId || !editName.trim()) return;
    await locationsStore.rename(editingId, editName);
    editingId = null;
    editName = "";
  }

  function cancelRename() {
    editingId = null;
    editName = "";
  }
</script>

<div class="space-y-4 sm:space-y-6">
  <!-- Capture card -->
  <Card class="border-primary/20 shadow-sm">
    <CardHeader class="pb-3">
      <CardTitle class="text-base sm:text-lg flex items-center gap-2">
        <Crosshair class="size-5 text-primary" />
        Capture current location
      </CardTitle>
      <CardDescription>
        Save your GPS position with a name. The current location will drive your dashboard layout later.
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-4">
      {#if !geoSupported}
        <div class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle class="size-4 shrink-0 mt-0.5" />
          Geolocation is not available in this environment.
        </div>
      {/if}

      <div class="space-y-2">
        <label for="location-name" class="text-sm font-medium">Location name</label>
        <Input
          id="location-name"
          bind:value={locationName}
          placeholder="e.g. Home, Office, Gym..."
          class="h-10"
          disabled={locationsStore.capturing}
          onkeydown={(e: KeyboardEvent) => e.key === "Enter" && handleCapture()}
        />
      </div>

      <label class="flex items-center gap-2 text-sm cursor-pointer select-none">
        <input
          type="checkbox"
          bind:checked={setAsCurrent}
          class="size-4 rounded border-input accent-primary"
          disabled={locationsStore.capturing}
        />
        Set as current location
      </label>

      {#if locationsStore.captureError}
        <p class="text-sm text-destructive flex items-center gap-1.5">
          <AlertCircle class="size-4 shrink-0" />
          {locationsStore.captureError}
        </p>
      {/if}

      {#if locationsStore.lastCapture}
        <p class="text-xs text-muted-foreground font-mono">
          Last fix: {formatCoordinates(locationsStore.lastCapture.latitude, locationsStore.lastCapture.longitude)}
          · ±{Math.round(locationsStore.lastCapture.accuracy)}m
        </p>
      {/if}

      <Button
        class="w-full sm:w-auto gap-2 h-10"
        onclick={handleCapture}
        disabled={!geoSupported || locationsStore.capturing || !locationName.trim()}
      >
        {#if locationsStore.capturing}
          <Loader2 class="size-4 animate-spin" />
          Getting location...
        {:else}
          <Navigation class="size-4" />
          Capture & save
        {/if}
      </Button>
    </CardContent>
  </Card>

  <!-- Current location highlight -->
  {#if locationsStore.currentLocation}
    <Card class="bg-primary/5 border-primary/30">
      <CardContent class="p-4 flex items-start gap-3">
        <div class="p-2 rounded-full bg-primary/10 shrink-0">
          <Star class="size-5 text-primary fill-primary" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold text-primary uppercase tracking-wider mb-0.5">Current location</p>
          <p class="font-semibold truncate">{locationsStore.currentLocation.name}</p>
          <p class="text-xs text-muted-foreground font-mono mt-1 truncate">
            {formatCoordinates(locationsStore.currentLocation.latitude, locationsStore.currentLocation.longitude)}
          </p>
          {#if locationsStore.currentLocation.address}
            <p class="text-xs text-muted-foreground mt-1 line-clamp-2">{locationsStore.currentLocation.address}</p>
          {/if}
        </div>
      </CardContent>
    </Card>
  {/if}

  <!-- Saved list -->
  <div class="space-y-2">
    <h2 class="text-sm font-semibold text-muted-foreground uppercase tracking-wider px-0.5">
      Saved locations ({locationsStore.locations.length})
    </h2>

    {#if locationsStore.locations.length === 0}
      <div class="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        <MapPin class="size-8 mx-auto mb-2 opacity-40" />
        No saved locations yet. Capture your first one above.
      </div>
    {:else}
      <ul class="space-y-2">
        {#each locationsStore.locations as location (location.id)}
          <li class="rounded-xl border bg-card overflow-hidden">
            <div class="p-3 sm:p-4 flex items-start gap-3">
              <div
                class="p-2 rounded-lg shrink-0 {location.is_current ? 'bg-primary/10' : 'bg-muted'}"
              >
                <MapPin class="size-4 {location.is_current ? 'text-primary' : 'text-muted-foreground'}" />
              </div>

              <div class="flex-1 min-w-0">
                {#if editingId === location.id}
                  <div class="flex items-center gap-2">
                    <Input bind:value={editName} class="h-8 flex-1" />
                    <Button size="sm" class="h-8" onclick={saveRename}>Save</Button>
                    <Button size="sm" variant="ghost" class="h-8" onclick={cancelRename}>Cancel</Button>
                  </div>
                {:else}
                  <div class="flex items-center gap-2 flex-wrap">
                    <p class="font-medium truncate">{location.name}</p>
                    {#if location.is_current}
                      <Badge class="text-[10px] h-5">Current</Badge>
                    {/if}
                  </div>
                  <p class="text-xs text-muted-foreground font-mono mt-0.5">
                    {formatCoordinates(location.latitude, location.longitude)}
                    {#if location.accuracy}
                      · ±{Math.round(location.accuracy)}m
                    {/if}
                  </p>
                  {#if location.address}
                    <p class="text-xs text-muted-foreground mt-1 line-clamp-2">{location.address}</p>
                  {/if}
                {/if}
              </div>

              {#if editingId !== location.id}
                <div class="flex flex-col sm:flex-row gap-1 shrink-0">
                  {#if !location.is_current}
                    <Button
                      variant="outline"
                      size="sm"
                      class="h-8 text-xs"
                      onclick={() => locationsStore.setCurrent(location.id)}
                    >
                      Set current
                    </Button>
                  {/if}
                  <div class="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      class="h-8 text-xs"
                      onclick={() => startRename(location)}
                    >
                      Rename
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      class="size-8 text-destructive hover:text-destructive"
                      onclick={() => locationsStore.deleteLocation(location.id)}
                      aria-label="Delete location"
                    >
                      <Trash2 class="size-4" />
                    </Button>
                  </div>
                </div>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>
