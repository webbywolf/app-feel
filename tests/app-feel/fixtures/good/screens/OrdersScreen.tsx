// Every state has a branch.
import { ActivityIndicator, FlatList, Pressable, Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';

export function OrdersScreen() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['orders'], queryFn: () => [] as string[] });
  if (isPending) return <ActivityIndicator />;
  if (isError) {
    return (
      <Pressable onPress={() => refetch()} style={{ minHeight: 48 }}>
        <Text>Could not load. Try again.</Text>
      </Pressable>
    );
  }
  return (
    <FlatList
      data={data}
      renderItem={({ item }) => <Text>{item}</Text>}
      ListEmptyComponent={<Text>No orders yet.</Text>}
    />
  );
}
