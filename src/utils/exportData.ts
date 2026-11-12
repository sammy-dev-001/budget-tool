import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { fetchRecentTransactions } from '../db';

export async function exportTransactionsToCSV(): Promise<boolean> {
  try {
    // Fetch all transactions (large limit)
    const transactions = await fetchRecentTransactions(10000);

    if (transactions.length === 0) {
      return false; // Nothing to export
    }

    // CSV Header
    let csvString = 'ID,Date,Type,Amount,Category,Description\n';

    // CSV Rows
    for (const tx of transactions) {
      // Escape strings containing commas
      const description = tx.description ? `"${tx.description.replace(/"/g, '""')}"` : '';
      const category = tx.category ? `"${tx.category.replace(/"/g, '""')}"` : '';
      const amount = tx.amount.toString();
      const type = tx.type;
      const date = tx.date;
      const id = tx.id.toString();

      csvString += `${id},${date},${type},${amount},${category},${description}\n`;
    }

    // File name with timestamp
    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}-${String(now.getMinutes()).padStart(2,'0')}-${String(now.getSeconds()).padStart(2,'0')}`;
    const fileName = `budget_export_${timestamp}.csv`;
    // @ts-ignore
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;

    // Write file
    // @ts-ignore
    await FileSystem.writeAsStringAsync(fileUri, csvString, {
      // @ts-ignore
      encoding: FileSystem.EncodingType.UTF8,
    });

    // Share
    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: 'Export Transactions',
      });
      return true;
    } else {
      console.warn('Sharing is not available on this platform');
      return false;
    }
  } catch (error) {
    console.error('Error exporting to CSV:', error);
    throw error;
  }
}
