// Optional Microsoft Edge native messaging host. This process has no network code.
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

internal static class Host
{
    private const string Origin = "chrome-extension://idjhkbhajgokfaifcolhobfgcejhbpbk/";
    private const int MaxLength = 24 * 1024 * 1024;
    private static readonly JavaScriptSerializer Json =
        new JavaScriptSerializer { MaxJsonLength = MaxLength, RecursionLimit = 4 };

    private sealed class Request
    {
        public string op { get; set; }
        public string folder { get; set; }
        public string name { get; set; }
        public string data { get; set; }
    }

    private static bool ValidComponent(string value)
    {
        return !String.IsNullOrWhiteSpace(value)
            && value.IndexOfAny(Path.GetInvalidFileNameChars()) == -1
            && value.TrimEnd(' ', '.') == value
            && !Regex.IsMatch(value, @"^(CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9¹²³]|LPT[1-9¹²³])(\s*\.|$)",
                              RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    }

    private static string Write(Request request)
    {
        if (!ValidComponent(request.name) || request.name.Length > 180
            || !Regex.IsMatch(request.folder, @"^[a-zA-Z]:\\.+"))
            throw new InvalidDataException();
        foreach (string part in request.folder.Substring(3).Split('\\'))
            if (!ValidComponent(part)) throw new InvalidDataException();
        string folder = Path.GetFullPath(request.folder);
        DriveType drive = new DriveInfo(Path.GetPathRoot(folder)).DriveType;
        if (drive != DriveType.Fixed && drive != DriveType.Removable)
            throw new InvalidDataException();

        byte[] photo = Convert.FromBase64String(request.data);
        if (photo.Length > 16 * 1024 * 1024 || photo.Length < 4 ||
            photo[0] != 0xff || photo[1] != 0xd8) throw new InvalidDataException();
        using (var input = new MemoryStream(photo, false))
        using (var image = Image.FromStream(input, false, true))
        {
            if (image.RawFormat.Guid != ImageFormat.Jpeg.Guid ||
                image.Width != 3840 || image.Height != 2160) throw new InvalidDataException();
        }

        Directory.CreateDirectory(folder);
        for (int i = 0; i < 10000; i++)
        {
            string filename = request.name + (i == 0 ? "" : " (" + i + ")") + ".jpg";
            string target = Path.Combine(folder, filename);
            if (File.Exists(target) || Directory.Exists(target)) continue;
            // CreateNew also protects against another writer winning the race.
            FileStream output;
            try { output = new FileStream(target, FileMode.CreateNew, FileAccess.Write, FileShare.None); }
            catch (IOException)
            {
                if (File.Exists(target)) continue;
                throw;
            }
            using (output) output.Write(photo, 0, photo.Length);
            return filename;
        }
        throw new IOException();
    }

    private static void Reply(object result)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(Json.Serialize(result));
        using (var pipe = new BinaryWriter(Console.OpenStandardOutput()))
        {
            pipe.Write(bytes.Length);
            pipe.Write(bytes);
        }
    }

    public static int Main(string[] args)
    {
        if (args.Length == 0 || args[0] != Origin) return 1;
        try
        {
            using (var pipe = new BinaryReader(Console.OpenStandardInput()))
            {
                int length = pipe.ReadInt32();
                if (length <= 0 || length > MaxLength) throw new InvalidDataException();
                byte[] bytes = pipe.ReadBytes(length);
                if (bytes.Length != length) throw new EndOfStreamException();
                Request request = Json.Deserialize<Request>(Encoding.UTF8.GetString(bytes));
                if (request.op == "ping") Reply(new { ready = true });
                else if (request.op == "write") Reply(new { saved = Write(request) });
                else throw new InvalidDataException();
            }
            return 0;
        }
        catch (Exception) { Reply(new { error = "write_failed" }); return 1; }
    }
}
