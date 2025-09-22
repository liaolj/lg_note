<template>
  <page-meta :page-style="pageStyle"></page-meta>
  <slot />
</template>

<script>
export default {
  data() {
    return {
      pageStyle: 'background-color: #f5f7fb;',
    };
  },
};
</script>
