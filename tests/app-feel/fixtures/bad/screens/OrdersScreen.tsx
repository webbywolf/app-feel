// Planted fault: a screen that loads data and shows only the happy path.
import { FlatList, Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';

export function OrdersScreen() {
  const { data } = useQuery({ queryKey: ['orders'], queryFn: () => [] as string[] }); // expect: FEEL006
  return <FlatList data={data} renderItem={({ item }) => <Text>{item}</Text>} />;
}
