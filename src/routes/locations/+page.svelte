<script lang="ts">
  import LocationsWidget from "$lib/features/locations/ui/LocationsWidget.svelte";
  import Header from "$lib/components/Header.svelte";
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header title="Locations" showBack={true} showHome={true} />

  <main class="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 pb-10">
    <div class="max-w-3xl mx-auto w-full">
      <LocationsWidget />
    </div>
  </main>
</div>
