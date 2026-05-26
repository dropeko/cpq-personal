export function getInitialState() {
  return {
    businessId: null,
    title: '',
    client: '',
    date: '',
    forecast: {
      startMonth: null,
      duration: null,
      manual: false,
      values: {},
    },
    updatedAt: null,
  };
}
