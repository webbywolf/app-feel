// Planted fault: loading is handled, failure and "nothing here" are not.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';

export default function Orders() {
  const [rows, setRows] = useState<string[] | null>(null);
  useEffect(() => {
    fetch('https://example.invalid/orders') // expect: FEEL006
      .then((r) => r.json())
      .then(setRows);
  }, []);
  if (!rows) return <ActivityIndicator />;
  return <Text>{rows.join(', ')}</Text>;
}
