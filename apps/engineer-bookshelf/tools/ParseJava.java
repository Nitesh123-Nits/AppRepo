import javax.tools.*;
import com.sun.source.util.JavacTask;
import java.net.URI;
import java.nio.file.*;
import java.util.*;

/** Parses every sample as a file, as class members, or as statements: one of the three must work. */
public class ParseJava {
    static final JavaCompiler JC = ToolProvider.getSystemJavaCompiler();

    static List<String> errors(String src) throws Exception {
        var diags = new DiagnosticCollector<JavaFileObject>();
        var file = new SimpleJavaFileObject(URI.create("string:///T.java"), JavaFileObject.Kind.SOURCE) {
            @Override public CharSequence getCharContent(boolean b) { return src; }
        };
        ((JavacTask) JC.getTask(null, null, diags, null, null, List.of(file))).parse();
        List<String> out = new ArrayList<>();
        for (var d : diags.getDiagnostics())
            if (d.getKind() == Diagnostic.Kind.ERROR) out.add(d.getLineNumber() + ": " + d.getMessage(null));
        return out;
    }

    public static void main(String[] a) throws Exception {
        int bad = 0;
        try (var files = Files.list(Path.of(a[0]))) {
            for (Path p : files.sorted().toList()) {
                String s = Files.readString(p);
                var members = errors("class T {\n" + s + "\n}");
                if (members.isEmpty()) continue;
                var statements = errors("class T { void m() throws Exception {\n" + s + "\n} }");
                if (statements.isEmpty()) continue;
                // members followed by statements, separated by blank lines
                boolean ok = false;
                String[] parts = s.split("\n\n");
                boolean all = true;
                for (String part : parts)
                    if (!errors("class T {\n" + part + "\n}").isEmpty()
                            && !errors("class T { Object m() throws Exception {\n" + part + "\n} }").isEmpty()) all = false;
                ok = all;
                if (!ok) { bad++; System.err.println(p.getFileName() + " members:" + members.subList(0, 1) + " statements:" + statements.subList(0, 1)); }
            }
        }
        System.exit(bad == 0 ? 0 : 1);
    }
}
